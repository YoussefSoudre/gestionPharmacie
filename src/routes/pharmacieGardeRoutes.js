import express from 'express';
import { body, query, param } from 'express-validator';
import * as pharmacieGardeController from '../controllers/pharmacieGardeController.js';
import { verifierToken, verifierRole } from '../controllers/authController.js';

const router = express.Router();

// ==================== VALIDATION MIDDLEWARE ====================

// Validation pour créer une garde
const validationCreerGarde = [
    body('pharmacie_id')
        .notEmpty()
        .withMessage('L\'ID de la pharmacie est requis')
        .isMongoId()
        .withMessage('ID de pharmacie invalide'),
    
    body('type_garde')
        .isIn(['normale', 'weekend', 'ferie', 'nuit', 'urgence'])
        .withMessage('Type de garde invalide'),
    
    body('date_debut')
        .isISO8601()
        .withMessage('Date de début invalide'),
    
    body('date_fin')
        .isISO8601()
        .withMessage('Date de fin invalide')
        .custom((value, { req }) => {
            if (new Date(value) <= new Date(req.body.date_debut)) {
                throw new Error('La date de fin doit être postérieure à la date de début');
            }
            return true;
        }),
    
    body('heure_debut')
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Format d\'heure de début invalide (HH:MM)'),
    
    body('heure_fin')
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Format d\'heure de fin invalide (HH:MM)'),
    
    body('zone_couverture')
        .notEmpty()
        .withMessage('La zone de couverture est requise')
        .isLength({ min: 2, max: 100 })
        .withMessage('La zone de couverture doit contenir entre 2 et 100 caractères'),
    
    body('telephone_garde')
        .notEmpty()
        .withMessage('Le téléphone de garde est requis')
        .isMobilePhone('any')
        .withMessage('Numéro de téléphone invalide'),
    
    body('priorite')
        .optional()
        .isInt({ min: 1, max: 10 })
        .withMessage('La priorité doit être entre 1 et 10'),
    
    body('notes')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Les notes ne peuvent pas dépasser 500 caractères')
];

// Validation pour la recherche de gardes
const validationRechercheGardes = [
    query('zone')
        .optional()
        .isLength({ min: 2, max: 100 })
        .withMessage('La zone doit contenir entre 2 et 100 caractères'),
    
    query('statut')
        .optional()
        .isIn(['programmee', 'active', 'terminee', 'annulee'])
        .withMessage('Statut invalide'),
    
    query('type_garde')
        .optional()
        .isIn(['normale', 'weekend', 'ferie', 'nuit', 'urgence'])
        .withMessage('Type de garde invalide'),
    
    query('date_debut')
        .optional()
        .isISO8601()
        .withMessage('Date de début invalide'),
    
    query('date_fin')
        .optional()
        .isISO8601()
        .withMessage('Date de fin invalide'),
    
    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('La page doit être un nombre positif'),
    
    query('limite')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('La limite doit être entre 1 et 100'),
    
    query('latitude')
        .optional()
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude invalide'),
    
    query('longitude')
        .optional()
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude invalide'),
    
    query('rayon')
        .optional()
        .isFloat({ min: 0.1, max: 100 })
        .withMessage('Le rayon doit être entre 0.1 et 100 km')
];

// Validation pour générer un planning
const validationGenererPlanning = [
    body('zone')
        .notEmpty()
        .withMessage('La zone est requise')
        .isLength({ min: 2, max: 100 })
        .withMessage('La zone doit contenir entre 2 et 100 caractères'),
    
    body('date_debut')
        .isISO8601()
        .withMessage('Date de début invalide'),
    
    body('date_fin')
        .isISO8601()
        .withMessage('Date de fin invalide')
        .custom((value, { req }) => {
            const dateDebut = new Date(req.body.date_debut);
            const dateFin = new Date(value);
            
            if (dateFin <= dateDebut) {
                throw new Error('La date de fin doit être postérieure à la date de début');
            }
            
            // Vérifier que la période n'est pas trop longue (max 1 an)
            const unAn = 365 * 24 * 60 * 60 * 1000;
            if (dateFin - dateDebut > unAn) {
                throw new Error('La période ne peut pas dépasser 1 an');
            }
            
            return true;
        })
];

// Validation pour l'annulation
const validationAnnulerGarde = [
    body('raison')
        .notEmpty()
        .withMessage('La raison de l\'annulation est requise')
        .isLength({ min: 5, max: 200 })
        .withMessage('La raison doit contenir entre 5 et 200 caractères')
];

// ==================== ROUTES PUBLIQUES ====================

// Rechercher les pharmacies de garde actuelles (accessible au public)
router.get('/actuelles', 
    validationRechercheGardes,
    pharmacieGardeController.trouverPharmaciesGardeActuelles
);

// Trouver la prochaine pharmacie de garde
router.get('/prochaine',
    query('zone').notEmpty().withMessage('La zone est requise'),
    pharmacieGardeController.trouverProchainePharmacieGarde
);

// ==================== ROUTES AUTHENTIFIÉES ====================

// Obtenir toutes les gardes (avec filtres)
router.get('/',
    verifierToken,
    validationRechercheGardes,
    pharmacieGardeController.obtenirGardes
);

// Obtenir une garde spécifique
router.get('/:id',
    verifierToken,
    param('id').isMongoId().withMessage('ID invalide'),
    pharmacieGardeController.obtenirGarde
);

// Créer une nouvelle garde
router.post('/',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    validationCreerGarde,
    pharmacieGardeController.creerGarde
);

// Mettre à jour une garde
router.put('/:id',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    param('id').isMongoId().withMessage('ID invalide'),
    validationCreerGarde,
    pharmacieGardeController.mettreAJourGarde
);

// Supprimer une garde
router.delete('/:id',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    param('id').isMongoId().withMessage('ID invalide'),
    pharmacieGardeController.supprimerGarde
);

// ==================== ROUTES DE GESTION ====================

// Générer un planning automatique (admin seulement)
router.post('/planning/generer',
    verifierToken,
    verifierRole(['admin']),
    validationGenererPlanning,
    pharmacieGardeController.genererPlanningAutomatique
);

// Démarrer une garde
router.patch('/:id/demarrer',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    param('id').isMongoId().withMessage('ID invalide'),
    pharmacieGardeController.demarrerGarde
);

// Terminer une garde
router.patch('/:id/terminer',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    param('id').isMongoId().withMessage('ID invalide'),
    pharmacieGardeController.terminerGarde
);

// Annuler une garde
router.patch('/:id/annuler',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    param('id').isMongoId().withMessage('ID invalide'),
    validationAnnulerGarde,
    pharmacieGardeController.annulerGarde
);

// ==================== ROUTES STATISTIQUES ====================

// Obtenir les statistiques des gardes
router.get('/stats/general',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    query('zone').optional().isLength({ min: 2, max: 100 }),
    query('date_debut').optional().isISO8601(),
    query('date_fin').optional().isISO8601(),
    pharmacieGardeController.obtenirStatistiques
);

// ==================== ROUTES SPÉCIFIQUES À UNE PHARMACIE ====================

// Routes pour les pharmacies spécifiques (via /api/pharmacies/:pharmacie_id/gardes)
const routesPharmacieSpecifique = express.Router({ mergeParams: true });

// Obtenir les gardes d'une pharmacie spécifique
routesPharmacieSpecifique.get('/',
    verifierToken,
    validationRechercheGardes,
    async (req, res, next) => {
        // Ajouter l'ID de la pharmacie à la requête
        req.query.pharmacie_id = req.params.pharmacie_id;
        next();
    },
    pharmacieGardeController.obtenirGardes
);

// Créer une garde pour une pharmacie spécifique
routesPharmacieSpecifique.post('/',
    verifierToken,
    verifierRole(['admin', 'pharmacien']),
    validationCreerGarde,
    async (req, res, next) => {
        // Assigner automatiquement l'ID de la pharmacie
        req.body.pharmacie_id = req.params.pharmacie_id;
        next();
    },
    pharmacieGardeController.creerGarde
);

export { routesPharmacieSpecifique };
export default router;