import {
    genererRapportVentes,
    genererRapportStock,
    getRapportsPharmacie,
    getRapportById,
    supprimerRapport
} from '../controllers/rapportController.js';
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

// Validations pour la génération de rapport de ventes
const validateGenererRapportVentes = [
    body('date_debut').isISO8601().withMessage('Date de début invalide'),
    body('date_fin').isISO8601().withMessage('Date de fin invalide'),
    body('type_periode').optional().isIn(['jour', 'semaine', 'mois', 'trimestre', 'semestre', 'annee', 'personnalisee']).withMessage('Type de période invalide')
];

// Validations pour la génération de rapport de stock
const validateGenererRapportStock = [
    body('inclure_alertes').optional().isBoolean().withMessage('Inclure alertes doit être un booléen'),
    body('inclure_expiration').optional().isBoolean().withMessage('Inclure expiration doit être un booléen')
];

// Validation des paramètres
const validatePharmacieId = [
    param('pharmacieId').isMongoId().withMessage('ID de pharmacie invalide')
];

const validateRapportId = [
    param('id').isMongoId().withMessage('ID de rapport invalide')
];

// Validations pour les requêtes de liste
const validateRapportsQuery = [
    query('page').optional().isInt({ min: 1 }).withMessage('Page doit être un entier positif'),
    query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limite doit être entre 1 et 50'),
    query('type_rapport').optional().isIn(['ventes', 'stock', 'commandes', 'financier', 'medicaments_expires', 'alertes', 'fournisseurs', 'clients']).withMessage('Type de rapport invalide'),
    query('statut').optional().isIn(['en_cours', 'termine', 'erreur']).withMessage('Statut invalide')
];

const rapportRoutes = (app) => {
    // Route pour générer un rapport de ventes
    app.route('/api/pharmacies/:pharmacieId/rapports/ventes')
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateGenererRapportVentes,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('rapport', 'Génération d\'un rapport de ventes'),
            genererRapportVentes
        );

    // Route pour générer un rapport de stock
    app.route('/api/pharmacies/:pharmacieId/rapports/stock')
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateGenererRapportStock,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('rapport', 'Génération d\'un rapport de stock'),
            genererRapportStock
        );

    // Routes pour les rapports d'une pharmacie
    app.route('/api/pharmacies/:pharmacieId/rapports')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateRapportsQuery,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Consultation des rapports d\'une pharmacie'),
            getRapportsPharmacie
        );

    // Routes pour un rapport spécifique
    app.route('/api/rapports/:id')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateRapportId,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation d\'un rapport'),
            getRapportById
        )
        .delete(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateRapportId,
            handleValidationErrors,
            loggerMiddleware('suppression', 'Suppression d\'un rapport'),
            supprimerRapport
        );
};

export default rapportRoutes;