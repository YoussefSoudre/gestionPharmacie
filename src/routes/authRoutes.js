import { 
    inscription, 
    connexion, 
    deconnexion, 
    getProfile, 
    updateProfile, 
    changerMotDePasse 
} from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { loggerMiddleware } from '../middleware/loggerMiddleware.js';
import { body, validationResult } from 'express-validator';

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

// Validations pour l'inscription
const validateInscription = [
    body('nom').trim().isLength({ min: 2 }).withMessage('Le nom doit contenir au moins 2 caractères'),
    body('prenom').trim().isLength({ min: 2 }).withMessage('Le prénom doit contenir au moins 2 caractères'),
    body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
    body('telephone').trim().isLength({ min: 8 }).withMessage('Numéro de téléphone invalide'),
    body('mot_de_passe').isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères'),
    body('role').optional().isIn(['admin', 'pharmacien', 'client', 'fournisseur']).withMessage('Rôle invalide')
];

// Validations pour la connexion
const validateConnexion = [
    body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
    body('mot_de_passe').notEmpty().withMessage('Mot de passe requis')
];

// Validations pour la mise à jour du profil
const validateUpdateProfile = [
    body('nom').optional().trim().isLength({ min: 2 }).withMessage('Le nom doit contenir au moins 2 caractères'),
    body('prenom').optional().trim().isLength({ min: 2 }).withMessage('Le prénom doit contenir au moins 2 caractères'),
    body('telephone').optional().trim().isLength({ min: 8 }).withMessage('Numéro de téléphone invalide')
];

// Validations pour le changement de mot de passe
const validateChangePassword = [
    body('ancien_mot_de_passe').notEmpty().withMessage('Ancien mot de passe requis'),
    body('nouveau_mot_de_passe').isLength({ min: 6 }).withMessage('Le nouveau mot de passe doit contenir au moins 6 caractères')
];

const authRoutes = (app) => {
    // Route d'inscription
    app.route('/api/auth/inscription')
        .post(
            validateInscription,
            handleValidationErrors,
            loggerMiddleware('creation', 'Inscription d\'un nouvel utilisateur'),
            inscription
        );

    // Route de connexion
    app.route('/api/auth/connexion')
        .post(
            validateConnexion,
            handleValidationErrors,
            loggerMiddleware('connexion', 'Tentative de connexion'),
            connexion
        );

    // Route de déconnexion
    app.route('/api/auth/deconnexion')
        .post(
            authenticateToken,
            loggerMiddleware('deconnexion', 'Déconnexion utilisateur'),
            deconnexion
        );

    // Route pour obtenir le profil
    app.route('/api/auth/profile')
        .get(
            authenticateToken,
            loggerMiddleware('consultation', 'Consultation du profil utilisateur'),
            getProfile
        )
        .put(
            authenticateToken,
            validateUpdateProfile,
            handleValidationErrors,
            loggerMiddleware('modification', 'Mise à jour du profil utilisateur'),
            updateProfile
        );

    // Route pour changer le mot de passe
    app.route('/api/auth/changer-mot-de-passe')
        .post(
            authenticateToken,
            validateChangePassword,
            handleValidationErrors,
            loggerMiddleware('modification', 'Changement de mot de passe'),
            changerMotDePasse
        );
};

export default authRoutes;