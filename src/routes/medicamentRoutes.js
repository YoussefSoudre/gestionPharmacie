import {
    creerMedicament,
    getMedicaments,
    getMedicamentById,
    updateMedicament,
    supprimerMedicament,
    rechercheAvancee,
    getFormes,
    getFabricants
} from '../controllers/medicamentController.js';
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

// Validations pour la création d'un médicament
const validateCreateMedicament = [
    body('nom_commercial').trim().isLength({ min: 2 }).withMessage('Le nom commercial doit contenir au moins 2 caractères'),
    body('nom_scientifique').trim().isLength({ min: 2 }).withMessage('Le nom scientifique doit contenir au moins 2 caractères'),
    body('dosage').trim().isLength({ min: 1 }).withMessage('Le dosage est requis'),
    body('forme').isIn(['comprimé', 'gélule', 'sirop', 'injection', 'crème', 'pommade', 'gouttes', 'spray', 'suppositoire', 'autre']).withMessage('Forme pharmaceutique invalide'),
    body('fabricant').trim().isLength({ min: 2 }).withMessage('Le fabricant doit contenir au moins 2 caractères'),
    body('categorie_id').isMongoId().withMessage('ID de catégorie invalide'),
    body('code_barre').optional().trim().isLength({ min: 3 }).withMessage('Code-barres invalide'),
    body('dci').optional().trim().isLength({ min: 2 }).withMessage('DCI invalide'),
    body('classe_therapeutique').optional().trim().isLength({ min: 2 }).withMessage('Classe thérapeutique invalide'),
    body('voie_administration').optional().isIn(['orale', 'injectable', 'topique', 'nasale', 'oculaire', 'auriculaire', 'rectale', 'vaginale', 'inhalation']).withMessage('Voie d\'administration invalide'),
    body('prescription_requise').optional().isBoolean().withMessage('Prescription requise doit être un booléen'),
    body('contre_indications').optional().isArray().withMessage('Les contre-indications doivent être un tableau'),
    body('effets_secondaires').optional().isArray().withMessage('Les effets secondaires doivent être un tableau'),
    body('interactions').optional().isArray().withMessage('Les interactions doivent être un tableau')
];

// Validations pour la mise à jour d'un médicament
const validateUpdateMedicament = [
    body('nom_commercial').optional().trim().isLength({ min: 2 }).withMessage('Le nom commercial doit contenir au moins 2 caractères'),
    body('nom_scientifique').optional().trim().isLength({ min: 2 }).withMessage('Le nom scientifique doit contenir au moins 2 caractères'),
    body('dosage').optional().trim().isLength({ min: 1 }).withMessage('Le dosage est requis'),
    body('forme').optional().isIn(['comprimé', 'gélule', 'sirop', 'injection', 'crème', 'pommade', 'gouttes', 'spray', 'suppositoire', 'autre']).withMessage('Forme pharmaceutique invalide'),
    body('fabricant').optional().trim().isLength({ min: 2 }).withMessage('Le fabricant doit contenir au moins 2 caractères'),
    body('categorie_id').optional().isMongoId().withMessage('ID de catégorie invalide'),
    body('statut').optional().isIn(['actif', 'inactif', 'discontinué']).withMessage('Statut invalide'),
    body('prescription_requise').optional().isBoolean().withMessage('Prescription requise doit être un booléen')
];

// Validation des paramètres
const validateMedicamentId = [
    param('id').isMongoId().withMessage('ID de médicament invalide')
];

// Validations pour la recherche
const validateSearch = [
    query('page').optional().isInt({ min: 1 }).withMessage('Page doit être un entier positif'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite doit être entre 1 et 100'),
    query('search').optional().trim().isLength({ min: 1 }).withMessage('Terme de recherche invalide'),
    query('categorie').optional().isMongoId().withMessage('ID de catégorie invalide'),
    query('prescription_requise').optional().isBoolean().withMessage('Prescription requise doit être un booléen')
];

const medicamentRoutes = (app) => {
    // Routes principales pour les médicaments
    app.route('/api/medicaments')
        .get(
            optionalAuth,
            validateSearch,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation de la liste des médicaments'),
            getMedicaments
        )
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateCreateMedicament,
            handleValidationErrors,
            loggerMiddleware('creation', 'Création d\'un nouveau médicament'),
            creerMedicament
        );

    // Route pour la recherche avancée
    app.route('/api/medicaments/recherche-avancee')
        .get(
            optionalAuth,
            loggerMiddleware('consultation', 'Recherche avancée de médicaments'),
            rechercheAvancee
        );

    // Route pour obtenir les formes pharmaceutiques
    app.route('/api/medicaments/formes')
        .get(
            optionalAuth,
            loggerMiddleware('consultation', 'Consultation des formes pharmaceutiques'),
            getFormes
        );

    // Route pour obtenir les fabricants
    app.route('/api/medicaments/fabricants')
        .get(
            optionalAuth,
            loggerMiddleware('consultation', 'Consultation des fabricants'),
            getFabricants
        );

    // Routes pour un médicament spécifique
    app.route('/api/medicaments/:id')
        .get(
            optionalAuth,
            validateMedicamentId,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation d\'un médicament'),
            getMedicamentById
        )
        .put(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateMedicamentId,
            validateUpdateMedicament,
            handleValidationErrors,
            loggerMiddleware('modification', 'Mise à jour d\'un médicament'),
            updateMedicament
        )
        .delete(
            authenticateToken,
            authorizeRoles('admin'),
            validateMedicamentId,
            handleValidationErrors,
            loggerMiddleware('suppression', 'Suppression d\'un médicament'),
            supprimerMedicament
        );
};

export default medicamentRoutes;