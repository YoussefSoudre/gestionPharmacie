import mongoose from 'mongoose';
import { StockSchema } from '../models/stockModel.js';
import { MedicamentSchema } from '../models/medicamentModel.js';
import { PharmacieSchema } from '../models/pharmacieModel.js';
import { AlerteSchema } from '../models/alerteModel.js';
import { LogSchema } from '../models/logModel.js';

const Stock = mongoose.model('Stock', StockSchema);
const Medicament = mongoose.model('Medicament', MedicamentSchema);
const Pharmacie = mongoose.model('Pharmacie', PharmacieSchema);
const Alerte = mongoose.model('Alerte', AlerteSchema);
const Log = mongoose.model('Log', LogSchema);

// Ajouter du stock
export const ajouterStock = async (req, res) => {
    try {
        const { pharmacie_id, medicament_id, quantite_ajoutee, lot_numero, date_expiration, prix_achat, prix_vente } = req.body;

        // Vérifier les droits d'accès à la pharmacie
        if (req.user.role !== 'admin') {
            const pharmacie = await Pharmacie.findById(pharmacie_id);
            if (!pharmacie || pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé à cette pharmacie'
                });
            }
        }

        // Vérifier si le médicament existe
        const medicament = await Medicament.findById(medicament_id);
        if (!medicament) {
            return res.status(404).json({
                success: false,
                message: 'Médicament non trouvé'
            });
        }

        // Chercher un stock existant avec le même lot
        let stock = await Stock.findOne({
            pharmacie_id,
            medicament_id,
            lot_numero: lot_numero || null
        });

        if (stock) {
            // Mettre à jour le stock existant
            stock.quantite_disponible += quantite_ajoutee;
            if (prix_achat) stock.prix_achat = prix_achat;
            if (prix_vente) stock.prix_vente = prix_vente;
            if (date_expiration) stock.date_expiration = date_expiration;
            stock.updated_date = Date.now();
            
            await stock.verifierNiveauStock();
            await stock.save();
        } else {
            // Créer un nouveau stock
            stock = new Stock({
                pharmacie_id,
                medicament_id,
                quantite_disponible: quantite_ajoutee,
                lot_numero,
                date_expiration,
                prix_achat,
                prix_vente,
                quantite_minimale: req.body.quantite_minimale || 10
            });
            
            stock.calculerMarge();
            await stock.verifierNiveauStock();
            await stock.save();
        }

        const stockPopule = await Stock.findById(stock._id)
            .populate('medicament_id', 'nom_commercial nom_scientifique forme')
            .populate('pharmacie_id', 'nom');

        // Logger l'ajout de stock
        await Log.creerLog(req.user._id, 'stock_modification', `Ajout de stock: ${quantite_ajoutee} unités de ${medicament.nom_commercial}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Stock',
            entityId: stock._id,
            pharmacieId: pharmacie_id
        });

        res.status(201).json({
            success: true,
            message: 'Stock ajouté avec succès',
            data: stockPopule
        });
    } catch (error) {
        console.error('Erreur lors de l\'ajout du stock:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir le stock d'une pharmacie
export const getStockPharmacie = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { page = 1, limit = 20, search, statut_stock, alerte_niveau } = req.query;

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
        
        if (statut_stock) filtre.statut_stock = statut_stock;
        
        // Filtres pour les alertes de niveau
        if (alerte_niveau === 'critique') {
            filtre.statut_stock = { $in: ['critique', 'rupture'] };
        } else if (alerte_niveau === 'faible') {
            filtre.statut_stock = 'faible';
        }

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { 'medicament_id.nom_commercial': 1 }
        };

        let pipeline = [
            { $match: filtre },
            {
                $lookup: {
                    from: 'medicaments',
                    localField: 'medicament_id',
                    foreignField: '_id',
                    as: 'medicament'
                }
            },
            { $unwind: '$medicament' }
        ];

        // Ajouter un filtre de recherche si nécessaire
        if (search) {
            pipeline.push({
                $match: {
                    $or: [
                        { 'medicament.nom_commercial': new RegExp(search, 'i') },
                        { 'medicament.nom_scientifique': new RegExp(search, 'i') }
                    ]
                }
            });
        }

        pipeline.push(
            { $sort: { 'medicament.nom_commercial': 1 } },
            { $skip: (options.page - 1) * options.limit },
            { $limit: options.limit }
        );

        const stocks = await Stock.aggregate(pipeline);
        
        // Compter le total pour la pagination
        const totalPipeline = [...pipeline.slice(0, -2)];
        totalPipeline.push({ $count: 'total' });
        const totalResult = await Stock.aggregate(totalPipeline);
        const total = totalResult.length > 0 ? totalResult[0].total : 0;

        res.json({
            success: true,
            data: {
                stocks,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total,
                    pages: Math.ceil(total / options.limit)
                }
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération du stock:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Modifier la quantité d'un stock
export const modifierQuantiteStock = async (req, res) => {
    try {
        const { stockId } = req.params;
        const { quantite, type_operation } = req.body; // type_operation: 'ajout' ou 'retrait'

        const stock = await Stock.findById(stockId).populate('medicament_id pharmacie_id');
        
        if (!stock) {
            return res.status(404).json({
                success: false,
                message: 'Stock non trouvé'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin' && 
            stock.pharmacie_id.proprietaire_id.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé à ce stock'
            });
        }

        const ancienneQuantite = stock.quantite_disponible;

        if (type_operation === 'ajout') {
            stock.quantite_disponible += quantite;
        } else if (type_operation === 'retrait') {
            if (stock.quantite_disponible < quantite) {
                return res.status(400).json({
                    success: false,
                    message: 'Quantité insuffisante en stock'
                });
            }
            stock.quantite_disponible -= quantite;
        } else {
            return res.status(400).json({
                success: false,
                message: 'Type d\'opération invalide. Utilisez "ajout" ou "retrait"'
            });
        }

        stock.updated_date = Date.now();
        await stock.verifierNiveauStock();
        await stock.save();

        // Logger la modification
        await Log.creerLog(req.user._id, 'stock_modification', 
            `${type_operation} de stock: ${quantite} unités (${ancienneQuantite} → ${stock.quantite_disponible}) - ${stock.medicament_id.nom_commercial}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Stock',
            entityId: stockId,
            pharmacieId: stock.pharmacie_id._id,
            beforeData: { quantite_disponible: ancienneQuantite },
            afterData: { quantite_disponible: stock.quantite_disponible }
        });

        res.json({
            success: true,
            message: 'Quantité modifiée avec succès',
            data: stock
        });
    } catch (error) {
        console.error('Erreur lors de la modification du stock:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir les alertes de stock
export const getAlertesStock = async (req, res) => {
    try {
        const { pharmacieId } = req.params;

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

        const alertes = await Stock.find({
            pharmacie_id: pharmacieId,
            statut_stock: { $in: ['faible', 'critique', 'rupture'] }
        }).populate('medicament_id', 'nom_commercial nom_scientifique forme')
          .sort({ quantite_disponible: 1 });

        const alertesFormatees = alertes.map(stock => ({
            _id: stock._id,
            medicament: stock.medicament_id,
            quantite_disponible: stock.quantite_disponible,
            quantite_minimale: stock.quantite_minimale,
            statut_stock: stock.statut_stock,
            niveau_urgence: stock.statut_stock === 'rupture' ? 'critique' : 
                           stock.statut_stock === 'critique' ? 'haute' : 'moyenne',
            date_expiration: stock.date_expiration
        }));

        res.json({
            success: true,
            data: {
                alertes: alertesFormatees,
                total: alertesFormatees.length,
                ruptures: alertesFormatees.filter(a => a.statut_stock === 'rupture').length,
                critiques: alertesFormatees.filter(a => a.statut_stock === 'critique').length,
                faibles: alertesFormatees.filter(a => a.statut_stock === 'faible').length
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

// Vérifier les médicaments proches de l'expiration
export const getMedicamentsProchesExpiration = async (req, res) => {
    try {
        const { pharmacieId } = req.params;
        const { jours = 30 } = req.query; // Par défaut, alerter 30 jours avant expiration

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

        const dateLimit = new Date();
        dateLimit.setDate(dateLimit.getDate() + parseInt(jours));

        const medicamentsProchesExpiration = await Stock.find({
            pharmacie_id: pharmacieId,
            date_expiration: { $lte: dateLimit },
            quantite_disponible: { $gt: 0 }
        }).populate('medicament_id', 'nom_commercial nom_scientifique forme')
          .sort({ date_expiration: 1 });

        const medicamentsFormates = medicamentsProchesExpiration.map(stock => {
            const joursRestants = Math.ceil((stock.date_expiration - new Date()) / (1000 * 60 * 60 * 24));
            return {
                ...stock.toObject(),
                jours_restants: joursRestants,
                niveau_urgence: joursRestants <= 0 ? 'critique' : 
                               joursRestants <= 7 ? 'haute' : 'moyenne'
            };
        });

        res.json({
            success: true,
            data: {
                medicaments: medicamentsFormates,
                total: medicamentsFormates.length,
                expires: medicamentsFormates.filter(m => m.jours_restants <= 0).length,
                expires_7j: medicamentsFormates.filter(m => m.jours_restants > 0 && m.jours_restants <= 7).length,
                expires_30j: medicamentsFormates.filter(m => m.jours_restants > 7 && m.jours_restants <= 30).length
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des médicaments proches expiration:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Inventaire complet d'une pharmacie
export const getInventaire = async (req, res) => {
    try {
        const { pharmacieId } = req.params;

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

        const pipeline = [
            { $match: { pharmacie_id: new mongoose.Types.ObjectId(pharmacieId) } },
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
                $group: {
                    _id: '$medicament.categorie_id',
                    categorie_nom: { $first: '$categorie.nom' },
                    medicaments: {
                        $push: {
                            _id: '$_id',
                            medicament: '$medicament',
                            quantite_disponible: '$quantite_disponible',
                            quantite_minimale: '$quantite_minimale',
                            prix_achat: '$prix_achat',
                            prix_vente: '$prix_vente',
                            valeur_stock: { $multiply: ['$quantite_disponible', '$prix_achat'] },
                            statut_stock: '$statut_stock',
                            date_expiration: '$date_expiration',
                            lot_numero: '$lot_numero'
                        }
                    },
                    total_medicaments: { $sum: 1 },
                    valeur_totale: { $sum: { $multiply: ['$quantite_disponible', '$prix_achat'] } }
                }
            },
            { $sort: { categorie_nom: 1 } }
        ];

        const inventaire = await Stock.aggregate(pipeline);

        // Calculer les statistiques globales
        const statistiques = {
            total_categories: inventaire.length,
            total_medicaments: inventaire.reduce((sum, cat) => sum + cat.total_medicaments, 0),
            valeur_totale_stock: inventaire.reduce((sum, cat) => sum + cat.valeur_totale, 0),
            alertes_stock: await Stock.countDocuments({
                pharmacie_id: pharmacieId,
                statut_stock: { $in: ['faible', 'critique', 'rupture'] }
            })
        };

        res.json({
            success: true,
            data: {
                statistiques,
                inventaire_par_categorie: inventaire
            }
        });
    } catch (error) {
        console.error('Erreur lors de la génération de l\'inventaire:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};