import {
    creerPharmacie,
    getPharmacies,
    getPharmacieById,
    updatePharmacie,
    supprimerPharmacie,
    rechercherPharmaciesParLocalisation
} from '../controllers/pharmacieController.js';
import { authenticateToken, authorizeRoles, checkPharmacieAccess } from '../middleware/authMiddleware.js';
import { loggerMiddleware } from '../middleware/loggerMiddleware.js';
import { body, param, query, validationResult } from 'express-validator';

// Middleware de validation des erreurs
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Erreurs de validation',
            errors: errors.array()
        });
    }
    next();
};

// Validations pour la création d'une pharmacie
const validateCreatePharmacie = [
    body('nom').trim().isLength({ min: 2 }).withMessage('Le nom de la pharmacie doit contenir au moins 2 caractères'),
    body('adresse').trim().isLength({ min: 5 }).withMessage('L\'adresse doit contenir au moins 5 caractères'),
    body('ville').trim().isLength({ min: 2 }).withMessage('La ville doit contenir au moins 2 caractères'),
    body('region').trim().isLength({ min: 2 }).withMessage('La région doit contenir au moins 2 caractères'),
    body('telephone').trim().isLength({ min: 8 }).withMessage('Numéro de téléphone invalide'),
    body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
    body('licence_numero').trim().isLength({ min: 3 }).withMessage('Numéro de licence requis'),
    body('date_licence').isISO8601().withMessage('Date de licence invalide'),
    body('longitude').optional().isFloat({ min: -180, max: 180 }).withMessage('Longitude invalide'),
    body('latitude').optional().isFloat({ min: -90, max: 90 }).withMessage('Latitude invalide')
];

// Validations pour la mise à jour d'une pharmacie
const validateUpdatePharmacie = [
    body('nom').optional().trim().isLength({ min: 2 }).withMessage('Le nom de la pharmacie doit contenir au moins 2 caractères'),
    body('adresse').optional().trim().isLength({ min: 5 }).withMessage('L\'adresse doit contenir au moins 5 caractères'),
    body('ville').optional().trim().isLength({ min: 2 }).withMessage('La ville doit contenir au moins 2 caractères'),
    body('region').optional().trim().isLength({ min: 2 }).withMessage('La région doit contenir au moins 2 caractères'),
    body('telephone').optional().trim().isLength({ min: 8 }).withMessage('Numéro de téléphone invalide'),
    body('email').optional().isEmail().normalizeEmail().withMessage('Email invalide'),
    body('longitude').optional().isFloat({ min: -180, max: 180 }).withMessage('Longitude invalide'),
    body('latitude').optional().isFloat({ min: -90, max: 90 }).withMessage('Latitude invalide'),
    body('statut').optional().isIn(['active', 'inactive', 'suspendue']).withMessage('Statut invalide')
];

// Validation des paramètres
const validatePharmacieId = [
    param('id').isMongoId().withMessage('ID de pharmacie invalide')
];

// Validations pour la recherche par localisation
const validateLocationSearch = [
    query('latitude').isFloat({ min: -90, max: 90 }).withMessage('Latitude invalide'),
    query('longitude').isFloat({ min: -180, max: 180 }).withMessage('Longitude invalide'),
    query('rayon').optional().isFloat({ min: 0.1, max: 100 }).withMessage('Rayon doit être entre 0.1 et 100 km')
];

const pharmacieRoutes = (app) => {
    // Route pour créer une nouvelle pharmacie
    app.route('/api/pharmacies')
        .get(
            authenticateToken,
            loggerMiddleware('consultation', 'Consultation de la liste des pharmacies'),
            getPharmacies
        )
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateCreatePharmacie,
            handleValidationErrors,
            loggerMiddleware('creation', 'Création d\'une nouvelle pharmacie'),
            creerPharmacie
        );

    // Route pour rechercher des pharmacies par localisation
    app.route('/api/pharmacies/localisation')
        .get(
            validateLocationSearch,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Recherche de pharmacies par localisation'),
            rechercherPharmaciesParLocalisation
        );

    // Routes pour une pharmacie spécifique
    app.route('/api/pharmacies/:id')
        .get(
            authenticateToken,
            validatePharmacieId,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation d\'une pharmacie'),
            getPharmacieById
        )
        .put(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateUpdatePharmacie,
            handleValidationErrors,
            loggerMiddleware('modification', 'Mise à jour d\'une pharmacie'),
            updatePharmacie
        )
        .delete(
            authenticateToken,
            authorizeRoles('admin'),
            validatePharmacieId,
            handleValidationErrors,
            loggerMiddleware('suppression', 'Suppression d\'une pharmacie'),
            supprimerPharmacie
        );
};

export default pharmacieRoutes;