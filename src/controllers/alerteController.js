import mongoose from 'mongoose';
import { AlerteSchema } from '../models/alerteModel.js';
import { StockSchema } from '../models/stockModel.js';
import { PharmacieSchema } from '../models/pharmacieModel.js';
import { UtilisateurSchema } from '../models/utilisateurModel.js';
import { LogSchema } from '../models/logModel.js';

const Alerte = mongoose.model('Alerte', AlerteSchema);
const Stock = mongoose.model('Stock', StockSchema);
const Pharmacie = mongoose.model('Pharmacie', PharmacieSchema);
const Utilisateur = mongoose.model('Utilisateur', UtilisateurSchema);
const Log = mongoose.model('Log', LogSchema);

// Créer une nouvelle alerte
export const creerAlerte = async (req, res) => {
    try {
        const nouvelleAlerte = new Alerte({
            ...req.body,
            date_creation: Date.now()
        });

        await nouvelleAlerte.save();

        const alertePopulee = await Alerte.findById(nouvelleAlerte._id)
            .populate('pharmacie_id', 'nom')
            .populate('medicament_id', 'nom_commercial');

        // Logger la création de l'alerte
        await Log.creerLog(req.user._id, 'alerte', `Création d'alerte: ${nouvelleAlerte.type_alerte} - ${nouvelleAlerte.message}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Alerte',
            entityId: nouvelleAlerte._id,
            pharmacieId: req.body.pharmacie_id
        });

        res.status(201).json({
            success: true,
            message: 'Alerte créée avec succès',
            data: alertePopulee
        });
    } catch (error) {
        console.error('Erreur lors de la création de l\'alerte:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir les alertes d'une pharmacie
export const getAlertesPharmacie = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { page = 1, limit = 20, statut, type_alerte, niveau_priorite } = req.query;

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
        
        if (statut) filtre.statut = statut;
        if (type_alerte) filtre.type_alerte = type_alerte;
        if (niveau_priorite) filtre.niveau_priorite = niveau_priorite;

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { niveau_priorite: -1, date_creation: -1 }
        };

        const alertes = await Alerte.find(filtre)
            .populate('medicament_id', 'nom_commercial nom_scientifique')
            .populate('traite_par', 'nom prenom')
            .sort(options.sort)
            .limit(options.limit * 1)
            .skip((options.page - 1) * options.limit);

        const total = await Alerte.countDocuments(filtre);

        // Statistiques des alertes
        const statistiques = await Alerte.aggregate([
            { $match: { pharmacie_id: new mongoose.Types.ObjectId(pharmacieId) } },
            {
                $group: {
                    _id: null,
                    total_alertes: { $sum: 1 },
                    alertes_actives: { $sum: { $cond: [{ $eq: ['$statut', 'active'] }, 1, 0] } },
                    alertes_critiques: { $sum: { $cond: [{ $eq: ['$niveau_priorite', 'critique'] }, 1, 0] } },
                    alertes_par_type: {
                        $push: {
                            type: '$type_alerte',
                            statut: '$statut',
                            niveau: '$niveau_priorite'
                        }
                    }
                }
            }
        ]);

        res.json({
            success: true,
            data: {
                alertes,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total,
                    pages: Math.ceil(total / options.limit)
                },
                statistiques: statistiques[0] || {
                    total_alertes: 0,
                    alertes_actives: 0,
                    alertes_critiques: 0
                }
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des alertes:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Traiter une alerte
export const traiterAlerte = async (req, res) => {
    try {
        const { alerteId } = req.params;
        const { statut, commentaire } = req.body;

        const alerte = await Alerte.findById(alerteId).populate('pharmacie_id');

        if (!alerte) {
            return res.status(404).json({
                success: false,
                message: 'Alerte non trouvée'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin' && 
            alerte.pharmacie_id.proprietaire_id.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé à cette alerte'
            });
        }

        const ancienStatut = alerte.statut;
        
        alerte.statut = statut;
        alerte.date_traitement = Date.now();
        alerte.traite_par = req.user._id;
        alerte.updated_date = Date.now();

        if (commentaire) {
            alerte.actions_suggeres.push(commentaire);
        }

        await alerte.save();

        // Logger le traitement
        await Log.creerLog(req.user._id, 'modification', 
            `Traitement d'alerte: ${alerte.type_alerte} - Statut: ${ancienStatut} → ${statut}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Alerte',
            entityId: alerteId,
            pharmacieId: alerte.pharmacie_id._id,
            beforeData: { statut: ancienStatut },
            afterData: { statut: statut }
        });

        res.json({
            success: true,
            message: 'Alerte traitée avec succès',
            data: alerte
        });
    } catch (error) {
        console.error('Erreur lors du traitement de l\'alerte:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Système automatique de génération d'alertes
export const genererAlertesAutomatiques = async () => {
    try {
        console.log('🔍 Génération des alertes automatiques...');

        // 1. Alertes de stock faible/critique/rupture
        await genererAlertesStock();

        // 2. Alertes d'expiration proche
        await genererAlertesExpiration();

        // 3. Nettoyer les anciennes alertes résolues
        await nettoyerAnciennesAlertes();

        console.log('✅ Génération des alertes automatiques terminée');
    } catch (error) {
        console.error('❌ Erreur lors de la génération des alertes automatiques:', error);
    }
};

// Fonction pour générer les alertes de stock
const genererAlertesStock = async () => {
    try {
        // Trouver tous les stocks avec des problèmes
        const stocksProblematiques = await Stock.find({
            $or: [
                { statut_stock: 'faible' },
                { statut_stock: 'critique' },
                { statut_stock: 'rupture' }
            ]
        }).populate('medicament_id pharmacie_id');

        for (const stock of stocksProblematiques) {
            // Vérifier si une alerte similaire existe déjà
            const alerteExistante = await Alerte.findOne({
                pharmacie_id: stock.pharmacie_id._id,
                medicament_id: stock.medicament_id._id,
                type_alerte: `stock_${stock.statut_stock}`,
                statut: 'active'
            });

            if (!alerteExistante) {
                let niveauPriorite, message;
                
                switch (stock.statut_stock) {
                    case 'rupture':
                        niveauPriorite = 'critique';
                        message = `Rupture de stock - ${stock.medicament_id.nom_commercial} (0 unité disponible)`;
                        break;
                    case 'critique':
                        niveauPriorite = 'haute';
                        message = `Stock critique - ${stock.medicament_id.nom_commercial} (${stock.quantite_disponible} unités restantes, seuil min: ${stock.quantite_minimale})`;
                        break;
                    case 'faible':
                        niveauPriorite = 'moyenne';
                        message = `Stock faible - ${stock.medicament_id.nom_commercial} (${stock.quantite_disponible} unités restantes, seuil min: ${stock.quantite_minimale})`;
                        break;
                }

                const nouvelleAlerte = new Alerte({
                    pharmacie_id: stock.pharmacie_id._id,
                    medicament_id: stock.medicament_id._id,
                    type_alerte: `stock_${stock.statut_stock}`,
                    message,
                    niveau_priorite: niveauPriorite,
                    donnees_contexte: {
                        quantite_actuelle: stock.quantite_disponible,
                        quantite_minimale: stock.quantite_minimale
                    },
                    actions_suggeres: [
                        'Passer une commande urgente',
                        'Vérifier les fournisseurs disponibles',
                        'Informer les clients de la disponibilité limitée'
                    ]
                });

                await nouvelleAlerte.save();
                console.log(`🚨 Alerte créée: ${message}`);
            }
        }
    } catch (error) {
        console.error('Erreur lors de la génération des alertes de stock:', error);
    }
};

// Fonction pour générer les alertes d'expiration
const genererAlertesExpiration = async () => {
    try {
        const maintenant = new Date();
        const dans30Jours = new Date(maintenant.getTime() + (30 * 24 * 60 * 60 * 1000));
        const dans7Jours = new Date(maintenant.getTime() + (7 * 24 * 60 * 60 * 1000));

        // Médicaments expirant dans 30 jours
        const medicamentsExpiration30j = await Stock.find({
            date_expiration: { $lte: dans30Jours, $gt: dans7Jours },
            quantite_disponible: { $gt: 0 }
        }).populate('medicament_id pharmacie_id');

        for (const stock of medicamentsExpiration30j) {
            const alerteExistante = await Alerte.findOne({
                pharmacie_id: stock.pharmacie_id._id,
                medicament_id: stock.medicament_id._id,
                type_alerte: 'expiration_proche',
                statut: 'active'
            });

            if (!alerteExistante) {
                const joursRestants = Math.ceil((stock.date_expiration - maintenant) / (1000 * 60 * 60 * 24));
                
                const nouvelleAlerte = new Alerte({
                    pharmacie_id: stock.pharmacie_id._id,
                    medicament_id: stock.medicament_id._id,
                    type_alerte: 'expiration_proche',
                    message: `Expiration proche - ${stock.medicament_id.nom_commercial} expire dans ${joursRestants} jours (${stock.quantite_disponible} unités, lot: ${stock.lot_numero})`,
                    niveau_priorite: joursRestants <= 7 ? 'haute' : 'moyenne',
                    donnees_contexte: {
                        date_expiration: stock.date_expiration,
                        quantite_actuelle: stock.quantite_disponible,
                        jours_restants: joursRestants
                    },
                    actions_suggeres: [
                        'Proposer des remises pour écouler le stock',
                        'Contacter les clients habituels',
                        'Vérifier les possibilités de retour fournisseur'
                    ]
                });

                await nouvelleAlerte.save();
                console.log(`⏰ Alerte d'expiration créée: ${stock.medicament_id.nom_commercial} (${joursRestants} jours)`);
            }
        }

        // Médicaments expirés
        const medicamentsExpires = await Stock.find({
            date_expiration: { $lte: maintenant },
            quantite_disponible: { $gt: 0 }
        }).populate('medicament_id pharmacie_id');

        for (const stock of medicamentsExpires) {
            const alerteExistante = await Alerte.findOne({
                pharmacie_id: stock.pharmacie_id._id,
                medicament_id: stock.medicament_id._id,
                type_alerte: 'medicament_expire',
                statut: 'active'
            });

            if (!alerteExistante) {
                const nouvelleAlerte = new Alerte({
                    pharmacie_id: stock.pharmacie_id._id,
                    medicament_id: stock.medicament_id._id,
                    type_alerte: 'medicament_expire',
                    message: `Médicament expiré - ${stock.medicament_id.nom_commercial} (${stock.quantite_disponible} unités, lot: ${stock.lot_numero})`,
                    niveau_priorite: 'critique',
                    donnees_contexte: {
                        date_expiration: stock.date_expiration,
                        quantite_actuelle: stock.quantite_disponible
                    },
                    actions_suggeres: [
                        'Retirer immédiatement du stock de vente',
                        'Procéder à la destruction réglementaire',
                        'Documenter la perte pour comptabilité'
                    ]
                });

                await nouvelleAlerte.save();
                console.log(`🚫 Alerte médicament expiré: ${stock.medicament_id.nom_commercial}`);
            }
        }
    } catch (error) {
        console.error('Erreur lors de la génération des alertes d\'expiration:', error);
    }
};

// Fonction pour nettoyer les anciennes alertes
const nettoyerAnciennesAlertes = async () => {
    try {
        const il_y_a_30_jours = new Date(Date.now() - (30 * 24 * 60 * 60 * 1000));
        
        // Supprimer les alertes traitées depuis plus de 30 jours
        const result = await Alerte.deleteMany({
            statut: { $in: ['traitée', 'résolue'] },
            date_traitement: { $lt: il_y_a_30_jours }
        });

        if (result.deletedCount > 0) {
            console.log(`🧹 ${result.deletedCount} anciennes alertes supprimées`);
        }
    } catch (error) {
        console.error('Erreur lors du nettoyage des alertes:', error);
    }
};

// Planifier l'exécution automatique des alertes
export const demarrerSystemeAlertes = () => {
    console.log('🚀 Démarrage du système d\'alertes automatiques');
    
    // Exécution immédiate
    genererAlertesAutomatiques();
    
    // Exécution toutes les heures
    setInterval(genererAlertesAutomatiques, 60 * 60 * 1000);
    
    console.log('⏰ Système d\'alertes programmé pour s\'exécuter toutes les heures');
};