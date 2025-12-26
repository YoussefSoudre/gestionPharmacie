import {
    ajouterStock,
    getStockPharmacie,
    modifierQuantiteStock,
    getAlertesStock,
    getMedicamentsProchesExpiration,
    getInventaire
} from '../controllers/stockController.js';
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

// Validations pour l'ajout de stock
const validateAddStock = [
    body('pharmacie_id').isMongoId().withMessage('ID de pharmacie invalide'),
    body('medicament_id').isMongoId().withMessage('ID de médicament invalide'),
    body('quantite_ajoutee').isInt({ min: 1 }).withMessage('La quantité ajoutée doit être un entier positif'),
    body('prix_achat').isFloat({ min: 0 }).withMessage('Le prix d\'achat doit être un nombre positif'),
    body('prix_vente').isFloat({ min: 0 }).withMessage('Le prix de vente doit être un nombre positif'),
    body('date_expiration').isISO8601().withMessage('Date d\'expiration invalide'),
    body('lot_numero').optional().trim().isLength({ min: 1 }).withMessage('Numéro de lot invalide'),
    body('quantite_minimale').optional().isInt({ min: 0 }).withMessage('La quantité minimale doit être un entier positif ou zéro')
];

// Validations pour la modification de quantité
const validateModifyStock = [
    body('quantite').isInt({ min: 1 }).withMessage('La quantité doit être un entier positif'),
    body('type_operation').isIn(['ajout', 'retrait']).withMessage('Type d\'opération invalide (ajout ou retrait)')
];

// Validation des paramètres
const validatePharmacieId = [
    param('pharmacieId').isMongoId().withMessage('ID de pharmacie invalide')
];

const validateStockId = [
    param('stockId').isMongoId().withMessage('ID de stock invalide')
];

// Validations pour les requêtes de liste
const validateStockQuery = [
    query('page').optional().isInt({ min: 1 }).withMessage('Page doit être un entier positif'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite doit être entre 1 et 100'),
    query('search').optional().trim().isLength({ min: 1 }).withMessage('Terme de recherche invalide'),
    query('statut_stock').optional().isIn(['disponible', 'faible', 'critique', 'rupture', 'périmé']).withMessage('Statut de stock invalide'),
    query('alerte_niveau').optional().isIn(['critique', 'faible']).withMessage('Niveau d\'alerte invalide')
];

// Validations pour les médicaments proches expiration
const validateExpirationQuery = [
    query('jours').optional().isInt({ min: 1, max: 365 }).withMessage('Le nombre de jours doit être entre 1 et 365')
];

const stockRoutes = (app) => {
    // Route pour ajouter du stock
    app.route('/api/stock')
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateAddStock,
            handleValidationErrors,
            loggerMiddleware('stock_modification', 'Ajout de stock'),
            ajouterStock
        );

    // Routes pour le stock d'une pharmacie
    app.route('/api/pharmacies/:pharmacieId/stock')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateStockQuery,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Consultation du stock d\'une pharmacie'),
            getStockPharmacie
        );

    // Route pour modifier la quantité d'un stock
    app.route('/api/stock/:stockId/quantite')
        .put(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateStockId,
            validateModifyStock,
            handleValidationErrors,
            loggerMiddleware('stock_modification', 'Modification de quantité de stock'),
            modifierQuantiteStock
        );

    // Route pour obtenir les alertes de stock
    app.route('/api/pharmacies/:pharmacieId/stock/alertes')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Consultation des alertes de stock'),
            getAlertesStock
        );

    // Route pour obtenir les médicaments proches de l'expiration
    app.route('/api/pharmacies/:pharmacieId/stock/expirations')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateExpirationQuery,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Consultation des médicaments proches expiration'),
            getMedicamentsProchesExpiration
        );

    // Route pour obtenir l'inventaire complet
    app.route('/api/pharmacies/:pharmacieId/inventaire')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Génération d\'inventaire complet'),
            getInventaire
        );
};

export default stockRoutes;