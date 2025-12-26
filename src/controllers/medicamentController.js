import mongoose from 'mongoose';
import { MedicamentSchema } from '../models/medicamentModel.js';
import { CategorieSchema } from '../models/categorieModel.js';
import { LogSchema } from '../models/logModel.js';

const Medicament = mongoose.model('Medicament', MedicamentSchema);
const Categorie = mongoose.model('Categorie', CategorieSchema);
const Log = mongoose.model('Log', LogSchema);

// Créer un nouveau médicament
export const creerMedicament = async (req, res) => {
    try {
        // Vérifier que la catégorie existe
        const categorie = await Categorie.findById(req.body.categorie_id);
        if (!categorie) {
            return res.status(400).json({
                success: false,
                message: 'Catégorie invalide'
            });
        }

        const nouveauMedicament = new Medicament(req.body);
        await nouveauMedicament.save();

        const medicamentPopule = await Medicament.findById(nouveauMedicament._id)
            .populate('categorie_id', 'nom description');

        // Logger la création
        await Log.creerLog(req.user._id, 'creation', `Création d'un nouveau médicament: ${nouveauMedicament.nom_commercial}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Medicament',
            entityId: nouveauMedicament._id
        });

        res.status(201).json({
            success: true,
            message: 'Médicament créé avec succès',
            data: medicamentPopule
        });
    } catch (error) {
        console.error('Erreur lors de la création du médicament:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir tous les médicaments avec filtrage et recherche
export const getMedicaments = async (req, res) => {
    try {
        const { 
            page = 1, 
            limit = 10, 
            search, 
            categorie, 
            forme, 
            fabricant, 
            statut,
            prescription_requise 
        } = req.query;

        // Construire le filtre de recherche
        let filtre = {};
        
        if (search) {
            filtre.$or = [
                { nom_commercial: new RegExp(search, 'i') },
                { nom_scientifique: new RegExp(search, 'i') },
                { dci: new RegExp(search, 'i') }
            ];
        }
        
        if (categorie) filtre.categorie_id = categorie;
        if (forme) filtre.forme = forme;
        if (fabricant) filtre.fabricant = new RegExp(fabricant, 'i');
        if (statut) filtre.statut = statut;
        if (prescription_requise !== undefined) filtre.prescription_requise = prescription_requise === 'true';

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { nom_commercial: 1 }
        };

        const medicaments = await Medicament.find(filtre)
            .populate('categorie_id', 'nom description couleur')
            .sort(options.sort)
            .limit(options.limit * 1)
            .skip((options.page - 1) * options.limit);

        const total = await Medicament.countDocuments(filtre);

        res.json({
            success: true,
            data: {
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
        console.error('Erreur lors de la récupération des médicaments:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir un médicament par ID
export const getMedicamentById = async (req, res) => {
    try {
        const medicament = await Medicament.findById(req.params.id)
            .populate('categorie_id', 'nom description couleur icone');

        if (!medicament) {
            return res.status(404).json({
                success: false,
                message: 'Médicament non trouvé'
            });
        }

        res.json({
            success: true,
            data: medicament
        });
    } catch (error) {
        console.error('Erreur lors de la récupération du médicament:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Mettre à jour un médicament
export const updateMedicament = async (req, res) => {
    try {
        const medicament = await Medicament.findById(req.params.id);

        if (!medicament) {
            return res.status(404).json({
                success: false,
                message: 'Médicament non trouvé'
            });
        }

        // Vérifier la catégorie si elle est modifiée
        if (req.body.categorie_id && req.body.categorie_id !== medicament.categorie_id.toString()) {
            const categorie = await Categorie.findById(req.body.categorie_id);
            if (!categorie) {
                return res.status(400).json({
                    success: false,
                    message: 'Catégorie invalide'
                });
            }
        }

        const anciennesDonnees = { ...medicament.toObject() };
        
        const medicamentMisAJour = await Medicament.findByIdAndUpdate(
            req.params.id,
            { ...req.body, updated_date: Date.now() },
            { new: true, runValidators: true }
        ).populate('categorie_id', 'nom description couleur');

        // Logger la modification
        await Log.creerLog(req.user._id, 'modification', `Mise à jour du médicament: ${medicamentMisAJour.nom_commercial}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Medicament',
            entityId: req.params.id,
            beforeData: anciennesDonnees,
            afterData: medicamentMisAJour.toObject()
        });

        res.json({
            success: true,
            message: 'Médicament mis à jour avec succès',
            data: medicamentMisAJour
        });
    } catch (error) {
        console.error('Erreur lors de la mise à jour du médicament:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Supprimer un médicament
export const supprimerMedicament = async (req, res) => {
    try {
        const medicament = await Medicament.findById(req.params.id);

        if (!medicament) {
            return res.status(404).json({
                success: false,
                message: 'Médicament non trouvé'
            });
        }

        // Vérifier s'il y a des stocks existants (à implémenter avec le modèle Stock)
        // const stocksExistants = await Stock.find({ medicament_id: req.params.id });
        // if (stocksExistants.length > 0) {
        //     return res.status(400).json({
        //         success: false,
        //         message: 'Impossible de supprimer un médicament avec des stocks existants'
        //     });
        // }

        await Medicament.findByIdAndDelete(req.params.id);

        // Logger la suppression
        await Log.creerLog(req.user._id, 'suppression', `Suppression du médicament: ${medicament.nom_commercial}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Medicament',
            entityId: req.params.id,
            beforeData: medicament.toObject()
        });

        res.json({
            success: true,
            message: 'Médicament supprimé avec succès'
        });
    } catch (error) {
        console.error('Erreur lors de la suppression du médicament:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Recherche avancée de médicaments
export const rechercheAvancee = async (req, res) => {
    try {
        const { 
            nom, 
            dci, 
            classe_therapeutique, 
            forme, 
            voie_administration,
            avec_prescription,
            sans_prescription 
        } = req.query;

        let filtre = {};

        // Recherche textuelle
        if (nom) {
            filtre.$or = [
                { nom_commercial: new RegExp(nom, 'i') },
                { nom_scientifique: new RegExp(nom, 'i') }
            ];
        }

        if (dci) filtre.dci = new RegExp(dci, 'i');
        if (classe_therapeutique) filtre.classe_therapeutique = new RegExp(classe_therapeutique, 'i');
        if (forme) filtre.forme = forme;
        if (voie_administration) filtre.voie_administration = voie_administration;

        // Filtres par prescription
        if (avec_prescription === 'true') filtre.prescription_requise = true;
        if (sans_prescription === 'true') filtre.prescription_requise = false;

        // Toujours montrer uniquement les médicaments actifs pour la recherche publique
        filtre.statut = 'actif';

        const medicaments = await Medicament.find(filtre)
            .populate('categorie_id', 'nom couleur icone')
            .sort({ nom_commercial: 1 })
            .limit(50); // Limiter les résultats pour les performances

        res.json({
            success: true,
            data: {
                medicaments,
                total: medicaments.length
            }
        });
    } catch (error) {
        console.error('Erreur lors de la recherche avancée:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir les formes pharmaceutiques disponibles
export const getFormes = async (req, res) => {
    try {
        const formes = await Medicament.distinct('forme');
        
        res.json({
            success: true,
            data: formes.sort()
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des formes:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir les fabricants disponibles
export const getFabricants = async (req, res) => {
    try {
        const fabricants = await Medicament.distinct('fabricant');
        
        res.json({
            success: true,
            data: fabricants.sort()
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des fabricants:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};