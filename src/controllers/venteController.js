import mongoose from 'mongoose';
import { VenteSchema } from '../models/venteModel.js';
import { StockSchema } from '../models/stockModel.js';
import { MedicamentSchema } from '../models/medicamentModel.js';
import { PharmacieSchema } from '../models/pharmacieModel.js';
import { LogSchema } from '../models/logModel.js';

const Vente = mongoose.model('Vente', VenteSchema);
const Stock = mongoose.model('Stock', StockSchema);
const Medicament = mongoose.model('Medicament', MedicamentSchema);
const Pharmacie = mongoose.model('Pharmacie', PharmacieSchema);
const Log = mongoose.model('Log', LogSchema);

// Créer une nouvelle vente
export const creerVente = async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { pharmacie_id, details, client_id, client_nom, client_telephone, mode_paiement, montant_paye } = req.body;

        // Vérifier les droits d'accès à la pharmacie
        if (req.user.role !== 'admin') {
            const pharmacie = await Pharmacie.findById(pharmacie_id);
            if (!pharmacie || pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
                await session.abortTransaction();
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé à cette pharmacie'
                });
            }
        }

        // Vérifier et réserver le stock pour chaque médicament
        const detailsAvecStock = [];
        for (const detail of details) {
            const stock = await Stock.findOne({
                pharmacie_id,
                medicament_id: detail.medicament_id,
                quantite_disponible: { $gte: detail.quantite }
            }).populate('medicament_id').session(session);

            if (!stock) {
                await session.abortTransaction();
                const medicament = await Medicament.findById(detail.medicament_id);
                return res.status(400).json({
                    success: false,
                    message: `Stock insuffisant pour ${medicament ? medicament.nom_commercial : 'le médicament'}`
                });
            }

            // Utiliser le prix du stock si non spécifié
            const prixUnitaire = detail.prix_unitaire || stock.prix_vente;
            
            detailsAvecStock.push({
                ...detail,
                prix_unitaire: prixUnitaire,
                lot_numero: stock.lot_numero,
                stock_id: stock._id
            });
        }

        // Créer la vente
        const nouvelleVente = new Vente({
            pharmacie_id,
            client_id,
            client_nom,
            client_telephone,
            details: detailsAvecStock,
            mode_paiement,
            montant_paye: montant_paye || 0,
            vendeur_id: req.user._id
        });

        await nouvelleVente.save({ session });

        // Mettre à jour les stocks
        for (const detail of detailsAvecStock) {
            const stock = await Stock.findById(detail.stock_id).session(session);
            stock.quantite_disponible -= detail.quantite;
            stock.updated_date = Date.now();
            
            await stock.verifierNiveauStock();
            await stock.save({ session });
        }

        await session.commitTransaction();

        // Populer la vente créée
        const ventePopulee = await Vente.findById(nouvelleVente._id)
            .populate('pharmacie_id', 'nom')
            .populate('client_id', 'nom prenom email')
            .populate('vendeur_id', 'nom prenom')
            .populate('details.medicament_id', 'nom_commercial nom_scientifique forme');

        // Logger la vente
        await Log.creerLog(req.user._id, 'vente', `Nouvelle vente - Facture: ${nouvelleVente.numero_facture} - Montant: ${nouvelleVente.montant_total}€`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Vente',
            entityId: nouvelleVente._id,
            pharmacieId: pharmacie_id
        });

        res.status(201).json({
            success: true,
            message: 'Vente créée avec succès',
            data: ventePopulee
        });
    } catch (error) {
        await session.abortTransaction();
        console.error('Erreur lors de la création de la vente:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    } finally {
        session.endSession();
    }
};

// Obtenir les ventes d'une pharmacie
export const getVentesPharmacie = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { 
            page = 1, 
            limit = 20, 
            date_debut, 
            date_fin, 
            statut_paiement,
            mode_paiement,
            vendeur_id 
        } = req.query;

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin') {
            const pharmacie = await Pharmacie.findById(pharmacieId);
            if (!pharmacie || pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé à cette pharmacie'
                });
            }
        }

        let filtre = { pharmacie_id: pharmacieId };

        // Filtres de date
        if (date_debut || date_fin) {
            filtre.date_vente = {};
            if (date_debut) filtre.date_vente.$gte = new Date(date_debut);
            if (date_fin) {
                const dateFin = new Date(date_fin);
                dateFin.setHours(23, 59, 59, 999);
                filtre.date_vente.$lte = dateFin;
            }
        }

        if (statut_paiement) filtre.statut_paiement = statut_paiement;
        if (mode_paiement) filtre.mode_paiement = mode_paiement;
        if (vendeur_id) filtre.vendeur_id = vendeur_id;

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { date_vente: -1 }
        };

        const ventes = await Vente.find(filtre)
            .populate('client_id', 'nom prenom email telephone')
            .populate('vendeur_id', 'nom prenom')
            .populate('details.medicament_id', 'nom_commercial forme')
            .sort(options.sort)
            .limit(options.limit * 1)
            .skip((options.page - 1) * options.limit);

        const total = await Vente.countDocuments(filtre);

        // Calculer les statistiques pour la période
        const statistiques = await Vente.aggregate([
            { $match: filtre },
            {
                $group: {
                    _id: null,
                    total_ventes: { $sum: 1 },
                    chiffre_affaires: { $sum: '$montant_total' },
                    montant_paye: { $sum: '$montant_paye' },
                    montant_impaye: { $sum: '$montant_restant' }
                }
            }
        ]);

        res.json({
            success: true,
            data: {
                ventes,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total,
                    pages: Math.ceil(total / options.limit)
                },
                statistiques: statistiques[0] || {
                    total_ventes: 0,
                    chiffre_affaires: 0,
                    montant_paye: 0,
                    montant_impaye: 0
                }
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des ventes:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir une vente par ID
export const getVenteById = async (req, res) => {
    try {
        const vente = await Vente.findById(req.params.id)
            .populate('pharmacie_id', 'nom adresse ville telephone')
            .populate('client_id', 'nom prenom email telephone')
            .populate('vendeur_id', 'nom prenom')
            .populate('details.medicament_id', 'nom_commercial nom_scientifique forme dosage');

        if (!vente) {
            return res.status(404).json({
                success: false,
                message: 'Vente non trouvée'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin' && 
            vente.pharmacie_id.proprietaire_id.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé à cette vente'
            });
        }

        res.json({
            success: true,
            data: vente
        });
    } catch (error) {
        console.error('Erreur lors de la récupération de la vente:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Mettre à jour le statut de paiement d'une vente
export const updateStatutPaiement = async (req, res) => {
    try {
        const { montant_paye_supplementaire, mode_paiement } = req.body;

        const vente = await Vente.findById(req.params.id)
            .populate('pharmacie_id', 'proprietaire_id');

        if (!vente) {
            return res.status(404).json({
                success: false,
                message: 'Vente non trouvée'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin' && 
            vente.pharmacie_id.proprietaire_id.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé à cette vente'
            });
        }

        const anciennesDonnees = {
            montant_paye: vente.montant_paye,
            statut_paiement: vente.statut_paiement
        };

        // Mettre à jour le montant payé
        if (montant_paye_supplementaire > 0) {
            vente.montant_paye += montant_paye_supplementaire;
        }

        if (mode_paiement) {
            vente.mode_paiement = mode_paiement;
        }

        // Le middleware du modèle recalculera automatiquement le statut
        vente.updated_date = Date.now();
        await vente.save();

        // Logger la modification
        await Log.creerLog(req.user._id, 'modification', 
            `Mise à jour paiement - Facture: ${vente.numero_facture} - Nouveau montant payé: ${vente.montant_paye}€`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Vente',
            entityId: req.params.id,
            pharmacieId: vente.pharmacie_id._id,
            beforeData: anciennesDonnees,
            afterData: {
                montant_paye: vente.montant_paye,
                statut_paiement: vente.statut_paiement
            }
        });

        res.json({
            success: true,
            message: 'Statut de paiement mis à jour avec succès',
            data: {
                numero_facture: vente.numero_facture,
                montant_total: vente.montant_total,
                montant_paye: vente.montant_paye,
                montant_restant: vente.montant_restant,
                statut_paiement: vente.statut_paiement
            }
        });
    } catch (error) {
        console.error('Erreur lors de la mise à jour du paiement:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir les statistiques de vente
export const getStatistiquesVentes = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { periode = 'mois' } = req.query; // jour, semaine, mois, année

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin') {
            const pharmacie = await Pharmacie.findById(pharmacieId);
            if (!pharmacie || pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé à cette pharmacie'
                });
            }
        }

        // Calculer les dates selon la période
        let dateDebut = new Date();
        switch (periode) {
            case 'jour':
                dateDebut.setHours(0, 0, 0, 0);
                break;
            case 'semaine':
                dateDebut.setDate(dateDebut.getDate() - 7);
                break;
            case 'mois':
                dateDebut.setMonth(dateDebut.getMonth() - 1);
                break;
            case 'annee':
                dateDebut.setFullYear(dateDebut.getFullYear() - 1);
                break;
        }

        const pipeline = [
            {
                $match: {
                    pharmacie_id: new mongoose.Types.ObjectId(pharmacieId),
                    date_vente: { $gte: dateDebut }
                }
            },
            {
                $group: {
                    _id: null,
                    nombre_ventes: { $sum: 1 },
                    chiffre_affaires: { $sum: '$montant_total' },
                    montant_moyen_vente: { $avg: '$montant_total' },
                    montant_paye: { $sum: '$montant_paye' },
                    montant_impaye: { $sum: '$montant_restant' },
                    ventes_payees: {
                        $sum: { $cond: [{ $eq: ['$statut_paiement', 'payé'] }, 1, 0] }
                    },
                    ventes_impayees: {
                        $sum: { $cond: [{ $eq: ['$statut_paiement', 'impayé'] }, 1, 0] }
                    }
                }
            }
        ];

        const statistiques = await Vente.aggregate(pipeline);

        // Statistiques par mode de paiement
        const statsModePaiement = await Vente.aggregate([
            {
                $match: {
                    pharmacie_id: new mongoose.Types.ObjectId(pharmacieId),
                    date_vente: { $gte: dateDebut }
                }
            },
            {
                $group: {
                    _id: '$mode_paiement',
                    nombre: { $sum: 1 },
                    montant: { $sum: '$montant_total' }
                }
            }
        ]);

        // Top 10 des médicaments vendus
        const topMedicaments = await Vente.aggregate([
            {
                $match: {
                    pharmacie_id: new mongoose.Types.ObjectId(pharmacieId),
                    date_vente: { $gte: dateDebut }
                }
            },
            { $unwind: '$details' },
            {
                $group: {
                    _id: '$details.medicament_id',
                    quantite_vendue: { $sum: '$details.quantite' },
                    chiffre_affaires: { $sum: '$details.prix_total' }
                }
            },
            {
                $lookup: {
                    from: 'medicaments',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'medicament'
                }
            },
            { $unwind: '$medicament' },
            { $sort: { quantite_vendue: -1 } },
            { $limit: 10 }
        ]);

        res.json({
            success: true,
            data: {
                periode,
                statistiques_generales: statistiques[0] || {
                    nombre_ventes: 0,
                    chiffre_affaires: 0,
                    montant_moyen_vente: 0,
                    montant_paye: 0,
                    montant_impaye: 0,
                    ventes_payees: 0,
                    ventes_impayees: 0
                },
                statistiques_mode_paiement: statsModePaiement,
                top_medicaments: topMedicaments
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des statistiques:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Annuler une vente (remboursement)
export const annulerVente = async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { raison_annulation } = req.body;

        const vente = await Vente.findById(req.params.id)
            .populate('pharmacie_id', 'proprietaire_id').session(session);

        if (!vente) {
            await session.abortTransaction();
            return res.status(404).json({
                success: false,
                message: 'Vente non trouvée'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin' && 
            vente.pharmacie_id.proprietaire_id.toString() !== req.user._id.toString()) {
            await session.abortTransaction();
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé à cette vente'
            });
        }

        if (vente.statut_paiement === 'remboursé') {
            await session.abortTransaction();
            return res.status(400).json({
                success: false,
                message: 'Cette vente a déjà été remboursée'
            });
        }

        // Remettre les quantités en stock
        for (const detail of vente.details) {
            const stock = await Stock.findOne({
                pharmacie_id: vente.pharmacie_id._id,
                medicament_id: detail.medicament_id,
                lot_numero: detail.lot_numero
            }).session(session);

            if (stock) {
                stock.quantite_disponible += detail.quantite;
                stock.updated_date = Date.now();
                await stock.verifierNiveauStock();
                await stock.save({ session });
            }
        }

        // Marquer la vente comme remboursée
        vente.statut_paiement = 'remboursé';
        vente.commentaires = raison_annulation || 'Vente annulée/remboursée';
        vente.updated_date = Date.now();
        await vente.save({ session });

        await session.commitTransaction();

        // Logger l'annulation
        await Log.creerLog(req.user._id, 'modification', 
            `Annulation/remboursement de vente - Facture: ${vente.numero_facture} - Montant: ${vente.montant_total}€`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Vente',
            entityId: req.params.id,
            pharmacieId: vente.pharmacie_id._id,
            metadata: { raison_annulation }
        });

        res.json({
            success: true,
            message: 'Vente annulée et stock remis à jour avec succès'
        });
    } catch (error) {
        await session.abortTransaction();
        console.error('Erreur lors de l\'annulation de la vente:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    } finally {
        session.endSession();
    }
};