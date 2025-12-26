import express from 'express';
import { body, query, param } from 'express-validator';

import fideliteController from '../controllers/fideliteController.js';
import clientDetailleController from '../controllers/clientDetailleController.js';
import rendezVousController from '../controllers/rendezVousController.js';

// Middleware d'authentification (à adapter selon votre système)
const authenticateToken = (req, res, next) => {
    // Implémentation de l'authentification JWT
    // Pour l'exemple, on simule un utilisateur connecté
    req.user = {
        id: '64f5a7b2c8e9f1234567890a',
        pharmacie_id: '64f5a7b2c8e9f1234567890b',
        role: 'pharmacien'
    };
    next();
};

const router = express.Router();

// ========== ROUTES PROGRAMME DE FIDÉLITÉ ==========

// Programmes de fidélité
router.post('/fidelite/programme', 
    authenticateToken,
    [
        body('nom_programme').notEmpty().withMessage('Le nom du programme est requis'),
        body('configuration.type_programme').isIn(['points', 'niveaux', 'cashback', 'hybride']).withMessage('Type de programme invalide'),
        body('configuration.regles_accumulation.points_par_euro').isFloat({ min: 0 }).withMessage('Points par euro invalide')
    ],
    fideliteController.creerProgramme
);

router.get('/fidelite/programmes', 
    authenticateToken,
    [
        query('page').optional().isInt({ min: 1 }).withMessage('Page invalide'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite invalide')
    ],
    fideliteController.obtenirProgrammes
);

router.get('/fidelite/programme/:id', 
    authenticateToken,
    [param('id').isMongoId().withMessage('ID programme invalide')],
    fideliteController.obtenirProgramme
);

router.put('/fidelite/programme/:id', 
    authenticateToken,
    [param('id').isMongoId().withMessage('ID programme invalide')],
    fideliteController.mettreAJourProgramme
);

router.delete('/fidelite/programme/:id', 
    authenticateToken,
    [param('id').isMongoId().withMessage('ID programme invalide')],
    fideliteController.supprimerProgramme
);

// Gestion des points
router.post('/fidelite/points/ajouter',
    authenticateToken,
    [
        body('client_id').isMongoId().withMessage('ID client invalide'),
        body('points').isInt({ min: 1 }).withMessage('Nombre de points invalide'),
        body('programme_id').isMongoId().withMessage('ID programme invalide'),
        body('type_transaction').notEmpty().withMessage('Type de transaction requis')
    ],
    fideliteController.ajouterPoints
);

router.post('/fidelite/points/utiliser',
    authenticateToken,
    [
        body('client_id').isMongoId().withMessage('ID client invalide'),
        body('points').isInt({ min: 1 }).withMessage('Nombre de points invalide'),
        body('programme_id').isMongoId().withMessage('ID programme invalide')
    ],
    fideliteController.utiliserPoints
);

router.get('/fidelite/points/:clientId',
    authenticateToken,
    [
        param('clientId').isMongoId().withMessage('ID client invalide'),
        query('programme_id').isMongoId().withMessage('ID programme invalide')
    ],
    fideliteController.obtenirSoldePoints
);

// Récompenses
router.post('/fidelite/recompense',
    authenticateToken,
    [
        body('nom_recompense').notEmpty().withMessage('Nom de la récompense requis'),
        body('cout_points').isInt({ min: 1 }).withMessage('Coût en points invalide'),
        body('categorie').notEmpty().withMessage('Catégorie requise')
    ],
    fideliteController.creerRecompense
);

router.get('/fidelite/recompenses',
    authenticateToken,
    fideliteController.obtenirRecompenses
);

router.post('/fidelite/recompense/:id/echanger',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('ID récompense invalide'),
        body('client_id').isMongoId().withMessage('ID client invalide')
    ],
    fideliteController.echangerRecompense
);

// Leaderboard
router.get('/fidelite/leaderboard',
    authenticateToken,
    fideliteController.obtenirLeaderboard
);

router.post('/fidelite/leaderboard/update',
    authenticateToken,
    [
        body('points_ajoutes').isInt({ min: 1 }).withMessage('Points à ajouter invalides'),
        body('type_activite').notEmpty().withMessage('Type d\'activité requis')
    ],
    fideliteController.mettreAJourScore
);

// Statistiques fidélité
router.get('/fidelite/statistiques',
    authenticateToken,
    fideliteController.obtenirStatistiques
);

router.get('/fidelite/top-clients',
    authenticateToken,
    [query('programme_id').isMongoId().withMessage('ID programme invalide')],
    fideliteController.obtenirTopClients
);

// ========== ROUTES PROFILS CLIENTS DÉTAILLÉS ==========

// CRUD Profils clients
router.post('/clients-detailles',
    authenticateToken,
    [
        body('informations_personnelles.nom').notEmpty().withMessage('Nom requis'),
        body('informations_personnelles.prenom').notEmpty().withMessage('Prénom requis'),
        body('informations_personnelles.email').isEmail().withMessage('Email invalide')
    ],
    clientDetailleController.creerProfilClient
);

router.get('/clients-detailles',
    authenticateToken,
    [
        query('page').optional().isInt({ min: 1 }).withMessage('Page invalide'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite invalide')
    ],
    clientDetailleController.obtenirProfilsClients
);

router.get('/clients-detailles/:id',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID client invalide')],
    clientDetailleController.obtenirProfilClient
);

router.put('/clients-detailles/:id',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID client invalide')],
    clientDetailleController.mettreAJourProfilClient
);

// Historique médical
router.post('/clients-detailles/:id/historique-medical',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('ID client invalide'),
        body('type_element').notEmpty().withMessage('Type d\'élément requis'),
        body('description').notEmpty().withMessage('Description requise')
    ],
    clientDetailleController.ajouterHistoriqueMedical
);

router.get('/clients-detailles/:id/historique-medical',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID client invalide')],
    clientDetailleController.obtenirHistoriqueMedical
);

// Segmentation
router.post('/clients-detailles/:id/recalculer-segmentation',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID client invalide')],
    clientDetailleController.recalculerSegmentation
);

router.get('/clients-detailles/segments/statistiques',
    authenticateToken,
    clientDetailleController.obtenirStatistiquesSegments
);

router.get('/clients-detailles/segments/:segment',
    authenticateToken,
    clientDetailleController.obtenirClientsParSegment
);

// Interactions
router.post('/clients-detailles/:id/interaction',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('ID client invalide'),
        body('type_interaction').notEmpty().withMessage('Type d\'interaction requis'),
        body('description').notEmpty().withMessage('Description requise')
    ],
    clientDetailleController.enregistrerInteraction
);

router.get('/clients-detailles/:id/recommandations',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID client invalide')],
    clientDetailleController.obtenirRecommandations
);

// GDPR
router.get('/clients-detailles/:id/export-gdpr',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID client invalide')],
    clientDetailleController.exporterDonneesGDPR
);

router.delete('/clients-detailles/:id/gdpr-delete',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('ID client invalide'),
        body('motif_suppression').notEmpty().withMessage('Motif de suppression requis')
    ],
    clientDetailleController.supprimerProfilGDPR
);

// Prédictions
router.get('/clients-detailles/:id/predictions',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID client invalide')],
    clientDetailleController.obtenirPredictions
);

// ========== ROUTES RENDEZ-VOUS ==========

// Créneaux disponibles
router.post('/rendez-vous/creneaux',
    authenticateToken,
    [
        body('date_debut').isISO8601().withMessage('Date de début invalide'),
        body('date_fin').isISO8601().withMessage('Date de fin invalide'),
        body('heures_debut').notEmpty().withMessage('Heure de début requise'),
        body('heures_fin').notEmpty().withMessage('Heure de fin requise'),
        body('duree_creneau_minutes').isInt({ min: 15, max: 480 }).withMessage('Durée de créneau invalide')
    ],
    rendezVousController.creerCreneaux
);

router.get('/rendez-vous/creneaux/disponibles',
    authenticateToken,
    rendezVousController.obtenirCreneauxDisponibles
);

router.put('/rendez-vous/creneaux/:id',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID créneau invalide')],
    rendezVousController.mettreAJourCreneau
);

// CRUD Rendez-vous
router.post('/rendez-vous',
    authenticateToken,
    [
        body('creneau_id').isMongoId().withMessage('ID créneau invalide'),
        body('client_id').isMongoId().withMessage('ID client invalide'),
        body('type_service').notEmpty().withMessage('Type de service requis'),
        body('motif_rdv').notEmpty().withMessage('Motif du rendez-vous requis')
    ],
    rendezVousController.creerRendezVous
);

router.get('/rendez-vous',
    authenticateToken,
    [
        query('page').optional().isInt({ min: 1 }).withMessage('Page invalide'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite invalide')
    ],
    rendezVousController.obtenirRendezVous
);

router.get('/rendez-vous/:id',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID rendez-vous invalide')],
    rendezVousController.obtenirRendezVous
);

// Actions sur les rendez-vous
router.post('/rendez-vous/:id/confirmer',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID rendez-vous invalide')],
    rendezVousController.confirmerRendezVous
);

router.post('/rendez-vous/:id/annuler',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('ID rendez-vous invalide'),
        body('motif_annulation').notEmpty().withMessage('Motif d\'annulation requis')
    ],
    rendezVousController.annulerRendezVous
);

router.post('/rendez-vous/:id/terminer',
    authenticateToken,
    [param('id').isMongoId().withMessage('ID rendez-vous invalide')],
    rendezVousController.terminerRendezVous
);

router.post('/rendez-vous/:id/reprogrammer',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('ID rendez-vous invalide'),
        body('nouveau_creneau_id').isMongoId().withMessage('ID nouveau créneau invalide')
    ],
    rendezVousController.reprogrammerRendezVous
);

// Notifications et rappels
router.post('/rendez-vous/:id/rappel',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('ID rendez-vous invalide'),
        body('type_rappel').notEmpty().withMessage('Type de rappel requis'),
        body('canal').notEmpty().withMessage('Canal de communication requis')
    ],
    rendezVousController.envoyerRappel
);

router.get('/rendez-vous/notifications/attente',
    authenticateToken,
    rendezVousController.obtenirNotificationsAttente
);

// Statistiques et planning
router.get('/rendez-vous/statistiques',
    authenticateToken,
    rendezVousController.obtenirStatistiques
);

router.get('/rendez-vous/planning/:professionnelId',
    authenticateToken,
    [param('professionnelId').isMongoId().withMessage('ID professionnel invalide')],
    rendezVousController.obtenirPlanningProfessionnel
);

// ========== MIDDLEWARE DE GESTION D'ERREURS ==========

router.use((error, req, res, next) => {
    console.error('Erreur API:', error);
    
    if (error.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: 'Erreur de validation',
            errors: Object.values(error.errors).map(err => err.message)
        });
    }
    
    if (error.name === 'CastError') {
        return res.status(400).json({
            success: false,
            message: 'ID invalide'
        });
    }
    
    res.status(500).json({
        success: false,
        message: 'Erreur interne du serveur'
    });
});

export default router;