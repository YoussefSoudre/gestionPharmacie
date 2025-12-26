import mongoose from 'mongoose';
import { RapportSchema } from '../models/rapportModel.js';
import { VenteSchema } from '../models/venteModel.js';
import { StockSchema } from '../models/stockModel.js';
import { CommandeSchema } from '../models/commandeModel.js';
import { PharmacieSchema } from '../models/pharmacieModel.js';
import { LogSchema } from '../models/logModel.js';

const Rapport = mongoose.model('Rapport', RapportSchema);
const Vente = mongoose.model('Vente', VenteSchema);
const Stock = mongoose.model('Stock', StockSchema);
const Commande = mongoose.model('Commande', CommandeSchema);
const Pharmacie = mongoose.model('Pharmacie', PharmacieSchema);
const Log = mongoose.model('Log', LogSchema);

// Générer un rapport de ventes
export const genererRapportVentes = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { date_debut, date_fin, type_periode = 'personnalisee' } = req.body;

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

        const dateDebutObj = new Date(date_debut);
        const dateFinObj = new Date(date_fin);
        dateFinObj.setHours(23, 59, 59, 999);

        // Créer le rapport
        const rapport = new Rapport({
            pharmacie_id: pharmacieId,
            type_rapport: 'ventes',
            titre: `Rapport de ventes - ${dateDebutObj.toLocaleDateString()} au ${dateFinObj.toLocaleDateString()}`,
            description: `Rapport détaillé des ventes pour la période sélectionnée`,
            periode: {
                date_debut: dateDebutObj,
                date_fin: dateFinObj,
                type_periode
            },
            genere_par: req.user._id,
            donnees: {},
            statut: 'en_cours'
        });

        await rapport.save();

        // Générer les données du rapport
        const donneesRapport = await genererDonneesVentes(pharmacieId, dateDebutObj, dateFinObj);
        
        rapport.donnees = donneesRapport.donnees;
        rapport.statistiques = donneesRapport.statistiques;
        rapport.graphiques = donneesRapport.graphiques;
        rapport.statut = 'termine';
        rapport.duree_generation = Date.now() - rapport.date_generation;

        await rapport.save();

        // Logger la génération du rapport
        await Log.creerLog(req.user._id, 'rapport', `Génération de rapport de ventes - ${rapport.titre}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Rapport',
            entityId: rapport._id,
            pharmacieId
        });

        res.status(201).json({
            success: true,
            message: 'Rapport de ventes généré avec succès',
            data: rapport
        });
    } catch (error) {
        console.error('Erreur lors de la génération du rapport de ventes:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Générer un rapport de stock
export const genererRapportStock = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { inclure_alertes = true, inclure_expiration = true } = req.body;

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

        const rapport = new Rapport({
            pharmacie_id: pharmacieId,
            type_rapport: 'stock',
            titre: `Rapport d'inventaire - ${new Date().toLocaleDateString()}`,
            description: `État complet du stock au ${new Date().toLocaleDateString()}`,
            periode: {
                date_debut: new Date(),
                date_fin: new Date(),
                type_periode: 'jour'
            },
            genere_par: req.user._id,
            parametres: {
                inclure_alertes,
                inclure_expiration
            }
        });

        await rapport.save();

        // Générer les données du rapport
        const donneesRapport = await genererDonneesStock(pharmacieId, inclure_alertes, inclure_expiration);
        
        rapport.donnees = donneesRapport.donnees;
        rapport.statistiques = donneesRapport.statistiques;
        rapport.graphiques = donneesRapport.graphiques;
        rapport.statut = 'termine';
        rapport.duree_generation = Date.now() - rapport.date_generation;

        await rapport.save();

        // Logger la génération du rapport
        await Log.creerLog(req.user._id, 'rapport', `Génération de rapport de stock - ${rapport.titre}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Rapport',
            entityId: rapport._id,
            pharmacieId
        });

        res.status(201).json({
            success: true,
            message: 'Rapport de stock généré avec succès',
            data: rapport
        });
    } catch (error) {
        console.error('Erreur lors de la génération du rapport de stock:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir tous les rapports d'une pharmacie
export const getRapportsPharmacie = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { page = 1, limit = 10, type_rapport, statut } = req.query;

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
        if (type_rapport) filtre.type_rapport = type_rapport;
        if (statut) filtre.statut = statut;

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { date_generation: -1 }
        };

        const rapports = await Rapport.find(filtre)
            .populate('genere_par', 'nom prenom')
            .select('-donnees') // Exclure les données volumineuses de la liste
            .sort(options.sort)
            .limit(options.limit * 1)
            .skip((options.page - 1) * options.limit);

        const total = await Rapport.countDocuments(filtre);

        res.json({
            success: true,
            data: {
                rapports,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total,
                    pages: Math.ceil(total / options.limit)
                }
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des rapports:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir un rapport par ID
export const getRapportById = async (req, res) => {
    try {
        const rapport = await Rapport.findById(req.params.id)
            .populate('pharmacie_id', 'nom')
            .populate('genere_par', 'nom prenom');

        if (!rapport) {
            return res.status(404).json({
                success: false,
                message: 'Rapport non trouvé'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin') {
            const pharmacie = await Pharmacie.findById(rapport.pharmacie_id._id);
            if (!pharmacie || pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé à ce rapport'
                });
            }
        }

        res.json({
            success: true,
            data: rapport
        });
    } catch (error) {
        console.error('Erreur lors de la récupération du rapport:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Supprimer un rapport
export const supprimerRapport = async (req, res) => {
    try {
        const rapport = await Rapport.findById(req.params.id);

        if (!rapport) {
            return res.status(404).json({
                success: false,
                message: 'Rapport non trouvé'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin') {
            const pharmacie = await Pharmacie.findById(rapport.pharmacie_id);
            if (!pharmacie || pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé à ce rapport'
                });
            }
        }

        await Rapport.findByIdAndDelete(req.params.id);

        // Logger la suppression
        await Log.creerLog(req.user._id, 'suppression', `Suppression du rapport: ${rapport.titre}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Rapport',
            entityId: req.params.id,
            pharmacieId: rapport.pharmacie_id
        });

        res.json({
            success: true,
            message: 'Rapport supprimé avec succès'
        });
    } catch (error) {
        console.error('Erreur lors de la suppression du rapport:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Fonction utilitaire pour générer les données de ventes
const genererDonneesVentes = async (pharmacieId, dateDebut, dateFin) => {
    const pipeline = [
        {
            $match: {
                pharmacie_id: new mongoose.Types.ObjectId(pharmacieId),
                date_vente: { $gte: dateDebut, $lte: dateFin }
            }
        },
        {
            $facet: {
                // Statistiques générales
                statistiques: [
                    {
                        $group: {
                            _id: null,
                            total_ventes: { $sum: 1 },
                            chiffre_affaires: { $sum: '$montant_total' },
                            montant_moyen: { $avg: '$montant_total' },
                            montant_paye: { $sum: '$montant_paye' },
                            montant_impaye: { $sum: '$montant_restant' }
                        }
                    }
                ],
                // Ventes par jour
                ventes_par_jour: [
                    {
                        $group: {
                            _id: { $dateToString: { format: '%Y-%m-%d', date: '$date_vente' } },
                            nombre_ventes: { $sum: 1 },
                            montant: { $sum: '$montant_total' }
                        }
                    },
                    { $sort: { _id: 1 } }
                ],
                // Ventes par mode de paiement
                ventes_par_mode_paiement: [
                    {
                        $group: {
                            _id: '$mode_paiement',
                            nombre: { $sum: 1 },
                            montant: { $sum: '$montant_total' }
                        }
                    }
                ],
                // Top médicaments
                top_medicaments: [
                    { $unwind: '$details' },
                    {
                        $group: {
                            _id: '$details.medicament_id',
                            quantite_totale: { $sum: '$details.quantite' },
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
                    { $sort: { chiffre_affaires: -1 } },
                    { $limit: 10 }
                ]
            }
        }
    ];

    const resultats = await Vente.aggregate(pipeline);
    const donnees = resultats[0];

    return {
        donnees,
        statistiques: donnees.statistiques[0] || {},
        graphiques: [
            {
                type_graphique: 'ligne',
                titre: 'Évolution des ventes',
                donnees: donnees.ventes_par_jour
            },
            {
                type_graphique: 'camembert',
                titre: 'Répartition par mode de paiement',
                donnees: donnees.ventes_par_mode_paiement
            }
        ]
    };
};

// Fonction utilitaire pour générer les données de stock
const genererDonneesStock = async (pharmacieId, inclureAlertes, inclureExpiration) => {
    const pipeline = [
        {
            $match: { pharmacie_id: new mongoose.Types.ObjectId(pharmacieId) }
        },
        {
            $lookup: {
                from: 'medicaments',
                localField: 'medicament_id',
                foreignField: '_id',
                as: 'medicament'
            }
        },
        { $unwind: '$medicament' },
        {
            $lookup: {
                from: 'categories',
                localField: 'medicament.categorie_id',
                foreignField: '_id',
                as: 'categorie'
            }
        },
        { $unwind: '$categorie' },
        {
            $facet: {
                // Statistiques générales
                statistiques: [
                    {
                        $group: {
                            _id: null,
                            total_medicaments: { $sum: 1 },
                            stock_total: { $sum: '$quantite_disponible' },
                            valeur_totale: { $sum: { $multiply: ['$quantite_disponible', '$prix_achat'] } },
                            alertes_stock: {
                                $sum: {
                                    $cond: [
                                        { $in: ['$statut_stock', ['faible', 'critique', 'rupture']] },
                                        1, 0
                                    ]
                                }
                            }
                        }
                    }
                ],
                // Stock par catégorie
                stock_par_categorie: [
                    {
                        $group: {
                            _id: '$categorie._id',
                            nom_categorie: { $first: '$categorie.nom' },
                            nombre_medicaments: { $sum: 1 },
                            stock_total: { $sum: '$quantite_disponible' },
                            valeur_totale: { $sum: { $multiply: ['$quantite_disponible', '$prix_achat'] } }
                        }
                    },
                    { $sort: { valeur_totale: -1 } }
                ],
                // Alertes si demandées
                ...(inclureAlertes ? {
                    alertes: [
                        {
                            $match: {
                                statut_stock: { $in: ['faible', 'critique', 'rupture'] }
                            }
                        },
                        {
                            $project: {
                                medicament: '$medicament',
                                quantite_disponible: 1,
                                quantite_minimale: 1,
                                statut_stock: 1
                            }
                        }
                    ]
                } : {}),
                // Expirations si demandées
                ...(inclureExpiration ? {
                    expirations_proches: [
                        {
                            $match: {
                                date_expiration: {
                                    $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 jours
                                }
                            }
                        },
                        {
                            $project: {
                                medicament: '$medicament',
                                quantite_disponible: 1,
                                date_expiration: 1,
                                lot_numero: 1
                            }
                        },
                        { $sort: { date_expiration: 1 } }
                    ]
                } : {})
            }
        }
    ];

    const resultats = await Stock.aggregate(pipeline);
    const donnees = resultats[0];

    return {
        donnees,
        statistiques: donnees.statistiques[0] || {},
        graphiques: [
            {
                type_graphique: 'barre',
                titre: 'Répartition du stock par catégorie',
                donnees: donnees.stock_par_categorie
            }
        ]
    };
};