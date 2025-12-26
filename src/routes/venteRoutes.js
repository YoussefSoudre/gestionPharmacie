import {
    creerVente,
    getVentesPharmacie,
    getVenteById,
    updateStatutPaiement,
    getStatistiquesVentes,
    annulerVente
} from '../controllers/venteController.js';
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

// Validations pour la création d'une vente
const validateCreateVente = [
    body('pharmacie_id').isMongoId().withMessage('ID de pharmacie invalide'),
    body('details').isArray({ min: 1 }).withMessage('Au moins un détail de vente est requis'),
    body('details.*.medicament_id').isMongoId().withMessage('ID de médicament invalide'),
    body('details.*.quantite').isInt({ min: 1 }).withMessage('La quantité doit être un entier positif'),
    body('details.*.prix_unitaire').optional().isFloat({ min: 0 }).withMessage('Le prix unitaire doit être un nombre positif'),
    body('details.*.remise').optional().isFloat({ min: 0, max: 100 }).withMessage('La remise doit être entre 0 et 100'),
    body('details.*.taux_tva').optional().isFloat({ min: 0, max: 100 }).withMessage('Le taux de TVA doit être entre 0 et 100'),
    body('client_id').optional().isMongoId().withMessage('ID de client invalide'),
    body('client_nom').optional().trim().isLength({ min: 2 }).withMessage('Le nom du client doit contenir au moins 2 caractères'),
    body('client_telephone').optional().trim().isLength({ min: 8 }).withMessage('Numéro de téléphone client invalide'),
    body('mode_paiement').isIn(['especes', 'carte_bancaire', 'cheque', 'virement', 'credit']).withMessage('Mode de paiement invalide'),
    body('montant_paye').optional().isFloat({ min: 0 }).withMessage('Le montant payé doit être un nombre positif'),
    body('remise_globale').optional().isFloat({ min: 0, max: 100 }).withMessage('La remise globale doit être entre 0 et 100'),
    body('prescription_id').optional().trim().isLength({ min: 1 }).withMessage('ID de prescription invalide'),
    body('commentaires').optional().trim().isLength({ max: 500 }).withMessage('Les commentaires ne peuvent dépasser 500 caractères')
];

// Validations pour la mise à jour du statut de paiement
const validateUpdatePaiement = [
    body('montant_paye_supplementaire').optional().isFloat({ min: 0 }).withMessage('Le montant payé supplémentaire doit être un nombre positif'),
    body('mode_paiement').optional().isIn(['especes', 'carte_bancaire', 'cheque', 'virement', 'credit']).withMessage('Mode de paiement invalide')
];

// Validations pour l'annulation d'une vente
const validateAnnulerVente = [
    body('raison_annulation').optional().trim().isLength({ min: 5, max: 500 }).withMessage('La raison d\'annulation doit contenir entre 5 et 500 caractères')
];

// Validation des paramètres
const validatePharmacieId = [
    param('pharmacieId').isMongoId().withMessage('ID de pharmacie invalide')
];

const validateVenteId = [
    param('id').isMongoId().withMessage('ID de vente invalide')
];

// Validations pour les requêtes de liste
const validateVentesQuery = [
    query('page').optional().isInt({ min: 1 }).withMessage('Page doit être un entier positif'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite doit être entre 1 et 100'),
    query('date_debut').optional().isISO8601().withMessage('Date de début invalide'),
    query('date_fin').optional().isISO8601().withMessage('Date de fin invalide'),
    query('statut_paiement').optional().isIn(['payé', 'partiellement_payé', 'impayé', 'remboursé']).withMessage('Statut de paiement invalide'),
    query('mode_paiement').optional().isIn(['especes', 'carte_bancaire', 'cheque', 'virement', 'credit']).withMessage('Mode de paiement invalide'),
    query('vendeur_id').optional().isMongoId().withMessage('ID de vendeur invalide')
];

// Validations pour les statistiques
const validateStatistiquesQuery = [
    query('periode').optional().isIn(['jour', 'semaine', 'mois', 'annee']).withMessage('Période invalide')
];

const venteRoutes = (app) => {
    // Route pour créer une nouvelle vente
    app.route('/api/ventes')
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateCreateVente,
            handleValidationErrors,
            loggerMiddleware('vente', 'Création d\'une nouvelle vente'),
            creerVente
        );

    // Routes pour les ventes d'une pharmacie
    app.route('/api/pharmacies/:pharmacieId/ventes')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateVentesQuery,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Consultation des ventes d\'une pharmacie'),
            getVentesPharmacie
        );

    // Route pour les statistiques de ventes
    app.route('/api/pharmacies/:pharmacieId/ventes/statistiques')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validatePharmacieId,
            validateStatistiquesQuery,
            handleValidationErrors,
            checkPharmacieAccess,
            loggerMiddleware('consultation', 'Consultation des statistiques de ventes'),
            getStatistiquesVentes
        );

    // Routes pour une vente spécifique
    app.route('/api/ventes/:id')
        .get(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateVenteId,
            handleValidationErrors,
            loggerMiddleware('consultation', 'Consultation d\'une vente'),
            getVenteById
        );

    // Route pour mettre à jour le statut de paiement
    app.route('/api/ventes/:id/paiement')
        .put(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateVenteId,
            validateUpdatePaiement,
            handleValidationErrors,
            loggerMiddleware('modification', 'Mise à jour du statut de paiement'),
            updateStatutPaiement
        );

    // Route pour annuler une vente
    app.route('/api/ventes/:id/annuler')
        .post(
            authenticateToken,
            authorizeRoles('admin', 'pharmacien'),
            validateVenteId,
            validateAnnulerVente,
            handleValidationErrors,
            loggerMiddleware('modification', 'Annulation d\'une vente'),
            annulerVente
        );
};

export default venteRoutes;