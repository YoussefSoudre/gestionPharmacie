import mongoose from 'mongoose';
import { CategorieSchema } from '../models/categorieModel.js';
import { LogSchema } from '../models/logModel.js';
import { MedicamentSchema } from '../models/medicamentModel.js';

const Categorie = mongoose.model('Categorie', CategorieSchema);
const Log = mongoose.model('Log', LogSchema);
const Medicament = mongoose.model('Medicament', MedicamentSchema);

// Créer une nouvelle catégorie
export const creerCategorie = async (req, res) => {
    try {
        const nouvelleCategorie = new Categorie(req.body);
        await nouvelleCategorie.save();

        // Logger la création
        await Log.creerLog(req.user._id, 'creation', `Création d'une nouvelle catégorie: ${nouvelleCategorie.nom}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Categorie',
            entityId: nouvelleCategorie._id
        });

        res.status(201).json({
            success: true,
            message: 'Catégorie créée avec succès',
            data: nouvelleCategorie
        });
    } catch (error) {
        console.error('Erreur lors de la création de la catégorie:', error);
        
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: 'Une catégorie avec ce nom existe déjà'
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir toutes les catégories
export const getCategories = async (req, res) => {
    try {
        const { page = 1, limit = 20, statut, search } = req.query;

        let filtre = {};
        
        if (statut) filtre.statut = statut;
        if (search) filtre.nom = new RegExp(search, 'i');

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { nom: 1 }
        };

        const categories = await Categorie.find(filtre)
            .sort(options.sort)
            .limit(options.limit * 1)
            .skip((options.page - 1) * options.limit);

        const total = await Categorie.countDocuments(filtre);

        // Ajouter le nombre de médicaments par catégorie
        const categoriesAvecCompte = await Promise.all(categories.map(async (categorie) => {
            const nombreMedicaments = await Medicament.countDocuments({ 
                categorie_id: categorie._id,
                statut: 'actif' 
            });
            
            return {
                ...categorie.toObject(),
                nombre_medicaments: nombreMedicaments
            };
        }));

        res.json({
            success: true,
            data: {
                categories: categoriesAvecCompte,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total,
                    pages: Math.ceil(total / options.limit)
                }
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des catégories:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir une catégorie par ID
export const getCategorieById = async (req, res) => {
    try {
        const categorie = await Categorie.findById(req.params.id);

        if (!categorie) {
            return res.status(404).json({
                success: false,
                message: 'Catégorie non trouvée'
            });
        }

        // Compter les médicaments dans cette catégorie
        const nombreMedicaments = await Medicament.countDocuments({ 
            categorie_id: req.params.id,
            statut: 'actif' 
        });

        res.json({
            success: true,
            data: {
                ...categorie.toObject(),
                nombre_medicaments: nombreMedicaments
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération de la catégorie:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Mettre à jour une catégorie
export const updateCategorie = async (req, res) => {
    try {
        const categorie = await Categorie.findById(req.params.id);

        if (!categorie) {
            return res.status(404).json({
                success: false,
                message: 'Catégorie non trouvée'
            });
        }

        const anciennesDonnees = { ...categorie.toObject() };
        
        const categorieMiseAJour = await Categorie.findByIdAndUpdate(
            req.params.id,
            { ...req.body, updated_date: Date.now() },
            { new: true, runValidators: true }
        );

        // Logger la modification
        await Log.creerLog(req.user._id, 'modification', `Mise à jour de la catégorie: ${categorieMiseAJour.nom}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Categorie',
            entityId: req.params.id,
            beforeData: anciennesDonnees,
            afterData: categorieMiseAJour.toObject()
        });

        res.json({
            success: true,
            message: 'Catégorie mise à jour avec succès',
            data: categorieMiseAJour
        });
    } catch (error) {
        console.error('Erreur lors de la mise à jour de la catégorie:', error);
        
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: 'Une catégorie avec ce nom existe déjà'
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Supprimer une catégorie
export const supprimerCategorie = async (req, res) => {
    try {
        const categorie = await Categorie.findById(req.params.id);

        if (!categorie) {
            return res.status(404).json({
                success: false,
                message: 'Catégorie non trouvée'
            });
        }

        // Vérifier s'il y a des médicaments dans cette catégorie
        const medicamentsExistants = await Medicament.countDocuments({ 
            categorie_id: req.params.id 
        });

        if (medicamentsExistants > 0) {
            return res.status(400).json({
                success: false,
                message: `Impossible de supprimer une catégorie contenant ${medicamentsExistants} médicament(s). Veuillez d'abord réassigner ou supprimer les médicaments.`
            });
        }

        await Categorie.findByIdAndDelete(req.params.id);

        // Logger la suppression
        await Log.creerLog(req.user._id, 'suppression', `Suppression de la catégorie: ${categorie.nom}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Categorie',
            entityId: req.params.id,
            beforeData: categorie.toObject()
        });

        res.json({
            success: true,
            message: 'Catégorie supprimée avec succès'
        });
    } catch (error) {
        console.error('Erreur lors de la suppression de la catégorie:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir les médicaments d'une catégorie
export const getMedicamentsParCategorie = async (req, res) => {
    try {
        const { page = 1, limit = 10, statut = 'actif' } = req.query;

        const categorie = await Categorie.findById(req.params.id);
        if (!categorie) {
            return res.status(404).json({
                success: false,
                message: 'Catégorie non trouvée'
            });
        }

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { nom_commercial: 1 }
        };

        let filtre = { categorie_id: req.params.id };
        if (statut) filtre.statut = statut;

        const medicaments = await Medicament.find(filtre)
            .sort(options.sort)
            .limit(options.limit * 1)
            .skip((options.page - 1) * options.limit);

        const total = await Medicament.countDocuments(filtre);

        res.json({
            success: true,
            data: {
                categorie: categorie.nom,
                medicaments,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total,
                    pages: Math.ceil(total / options.limit)
                }
            }
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des médicaments par catégorie:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir des statistiques sur les catégories
export const getStatistiquesCategories = async (req, res) => {
    try {
        const pipeline = [
            {
                $lookup: {
                    from: 'medicaments',
                    localField: '_id',
                    foreignField: 'categorie_id',
                    as: 'medicaments'
                }
            },
            {
                $project: {
                    nom: 1,
                    description: 1,
                    couleur: 1,
                    statut: 1,
                    nombre_medicaments: { $size: '$medicaments' },
                    medicaments_actifs: {
                        $size: {
                            $filter: {
                                input: '$medicaments',
                                cond: { $eq: ['$$this.statut', 'actif'] }
                            }
                        }
                    }
                }
            },
            {
                $sort: { nombre_medicaments: -1 }
            }
        ];

        const statistiques = await Categorie.aggregate(pipeline);

        const total = await Categorie.countDocuments();
        const actives = await Categorie.countDocuments({ statut: 'active' });

        res.json({
            success: true,
            data: {
                statistiques_globales: {
                    total_categories: total,
                    categories_actives: actives,
                    categories_inactives: total - actives
                },
                categories_details: statistiques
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