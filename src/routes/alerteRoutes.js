import {
    creerAlerte,
    getAlertesPharmacie,
    traiterAlerte
} from '../controllers/alerteController.js';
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

// Validations pour la création d'une alerte
const validateCreateAlerte = [
    body('pharmacie_id').isMongoId().withMessage('ID de pharmacie invalide'),
    body('medicament_id').optional().isMongoId().withMessage('ID de médicament invalide'),
    body('type_alerte').isIn(['stock_faible', 'stock_critique', 'rupture_stock', 'expiration_proche', 'medicament_expire', 'commande_urgente', 'paiement_retard', 'generale']).withMessage('Type d\'alerte invalide'),
    body('message').trim().isLength({ min: 5, max: 500 }).withMessage('Le message doit contenir entre 5 et 500 caractères'),
    body('niveau_priorite').optional().isIn(['faible', 'moyenne', 'haute', 'critique']).withMessage('Niveau de priorité invalide'),
    body('actions_suggeres').optional().isArray().withMessage('Les actions suggérées doivent être un tableau'),
    body('donnees_contexte').optional().isObject().withMessage('Les données de contexte doivent être un objet')
];

// Validations pour le traitement d'une alerte
const validateTraiterAlerte = [
    body('statut').isIn(['active', 'traitée', 'ignorée', 'résolue']).withMessage('Statut invalide'),
    body('commentaire').optional().trim().isLength({ min: 5, max: 500 }).withMessage('Le commentaire doit contenir entre 5 et 500 caractères')
];

// Validation des paramètres
const validatePharmacieId = [
    param('pharmacieId').isMongoId().withMessage('ID de pharmacie invalide')
];

const validateAlerteId = [
    param('alerteId').isMongoId().withMessage('ID d\'alerte invalide')
];

// Validations pour les requêtes de liste
const validateAlertesQuery = [
    query('page').optional().isInt({ min: 1 }).withMessage('Page doit être un entier positif'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite doit être entre 1 et 100'),
    query('statut').optional().isIn(['active', 'traitée', 'ignorée', 'résolue']).withMessage('Statut invalide'),
    query('type_alerte').optional().isIn(['stock_faible', 'stock_critique', 'rupture_stock', 'expiration_proche', 'medicament_expire', 'commande_urgente', 'paiement_retard', 'generale']).withMessage('Type d\'alerte invalide'),
    query('niveau_priorite').optional().isIn(['faible', 'moyenne', 'haute', 'critique']).withMessage('Niveau de priorité invalide')
];

const alerteRoutes = (app) => {
    // Route pour créer une nouvelle alerte manuelle
    app.route('/api/alertes')
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateCreateAlerte,
            handleValidationErrors,
            loggerMiddleware('alerte', 'Création d\'une nouvelle alerte'),
            creerAlerte
        );

    // Routes pour les alertes d'une pharmacie
    app.route('/api/pharmacies/:pharmacieId/alertes')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateAlertesQuery,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Consultation des alertes d\'une pharmacie'),
            getAlertesPharmacie
        );

    // Route pour traiter une alerte
    app.route('/api/alertes/:alerteId/traiter')
        .put(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateAlerteId,
            validateTraiterAlerte,
            handleValidationErrors,
            loggerMiddleware('modification', 'Traitement d\'une alerte'),
            traiterAlerte
        );
};

export default alerteRoutes;