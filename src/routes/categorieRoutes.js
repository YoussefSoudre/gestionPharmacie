import {
    creerCategorie,
    getCategories,
    getCategorieById,
    updateCategorie,
    supprimerCategorie,
    getMedicamentsParCategorie,
    getStatistiquesCategories
} from '../controllers/categorieController.js';
import { authenticateToken, authorizeRoles, optionalAuth } from '../middleware/authMiddleware.js';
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

// Validations pour la création d'une catégorie
const validateCreateCategorie = [
    body('nom').trim().isLength({ min: 2 }).withMessage('Le nom de la catégorie doit contenir au moins 2 caractères'),
    body('description').optional().trim().isLength({ min: 5 }).withMessage('La description doit contenir au moins 5 caractères'),
    body('couleur').optional().matches(/^#[0-9A-F]{6}$/i).withMessage('Couleur hexadécimale invalide (format: #RRGGBB)'),
    body('icone').optional().trim().isLength({ min: 1 }).withMessage('Icône invalide')
];

// Validations pour la mise à jour d'une catégorie
const validateUpdateCategorie = [
    body('nom').optional().trim().isLength({ min: 2 }).withMessage('Le nom de la catégorie doit contenir au moins 2 caractères'),
    body('description').optional().trim().isLength({ min: 5 }).withMessage('La description doit contenir au moins 5 caractères'),
    body('couleur').optional().matches(/^#[0-9A-F]{6}$/i).withMessage('Couleur hexadécimale invalide (format: #RRGGBB)'),
    body('icone').optional().trim().isLength({ min: 1 }).withMessage('Icône invalide'),
    body('statut').optional().isIn(['active', 'inactive']).withMessage('Statut invalide')
];

// Validation des paramètres
const validateCategorieId = [
    param('id').isMongoId().withMessage('ID de catégorie invalide')
];

// Validations pour les requêtes de liste
const validateListQuery = [
    query('page').optional().isInt({ min: 1 }).withMessage('Page doit être un entier positif'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite doit être entre 1 et 100'),
    query('search').optional().trim().isLength({ min: 1 }).withMessage('Terme de recherche invalide'),
    query('statut').optional().isIn(['active', 'inactive']).withMessage('Statut invalide')
];

const categorieRoutes = (app) => {
    // Routes principales pour les catégories
    app.route('/api/categories')
        .get(
            optionalAuth,
            validateListQuery,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation de la liste des catégories'),
            getCategories
        )
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateCreateCategorie,
            handleValidationErrors,
            loggerMiddleware('creation', 'Création d\'une nouvelle catégorie'),
            creerCategorie
        );

    // Route pour obtenir les statistiques des catégories
    app.route('/api/categories/statistiques')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            loggerMiddleware('consultation', 'Consultation des statistiques des catégories'),
            getStatistiquesCategories
        );

    // Routes pour une catégorie spécifique
    app.route('/api/categories/:id')
        .get(
            optionalAuth,
            validateCategorieId,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation d\'une catégorie'),
            getCategorieById
        )
        .put(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateCategorieId,
            validateUpdateCategorie,
            handleValidationErrors,
            loggerMiddleware('modification', 'Mise à jour d\'une catégorie'),
            updateCategorie
        )
        .delete(
            authenticateToken,
            authorizeRoles('admin'),
            validateCategorieId,
            handleValidationErrors,
            loggerMiddleware('suppression', 'Suppression d\'une catégorie'),
            supprimerCategorie
        );

    // Route pour obtenir les médicaments d'une catégorie
    app.route('/api/categories/:id/medicaments')
        .get(
            optionalAuth,
            validateCategorieId,
            validateListQuery,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation des médicaments d\'une catégorie'),
            getMedicamentsParCategorie
        );
};

export default categorieRoutes;