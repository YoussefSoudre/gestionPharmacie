import authRoutes from './authRoutes.js';
import pharmacieRoutes from './pharmacieRoutes.js';
import medicamentRoutes from './medicamentRoutes.js';
import categorieRoutes from './categorieRoutes.js';
import stockRoutes from './stockRoutes.js';
import venteRoutes from './venteRoutes.js';
import rapportRoutes from './rapportRoutes.js';
import alerteRoutes from './alerteRoutes.js';
import pharmacieGardeRoutes, { routesPharmacieSpecifique } from './pharmacieGardeRoutes.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';
import { loggerMiddleware } from '../middleware/loggerMiddleware.js';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec, swaggerUiOptions } from '../config/swagger.js';
import mongoose from 'mongoose';
import { LogSchema } from '../models/logModel.js';

const Log = mongoose.model('Log', LogSchema);

const routes = (app) => {
    // Middleware global pour les en-têtes CORS
    app.use((req, res, next) => {
        res.header('Access-Control-Allow-Origin', '*');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-access-token');
        
        if (req.method === 'OPTIONS') {
            return res.sendStatus(200);
        }
        next();
    });

    // Documentation Swagger
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerUiOptions));
    
    // Endpoint pour la spécification OpenAPI en JSON
    app.get('/api-docs.json', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(swaggerSpec);
    });

    // Route de test pour vérifier que l'API fonctionne
    app.get('/api/health', (req, res) => {
        res.json({
            success: true,
            message: 'API Pharmacie - Système opérationnel ',
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            features: {
                websocket: true,
                swagger: true,
                mongodb: true,
                realtime_notifications: true
            }
        });
    });

    // Route pour obtenir les informations de l'API
    app.get('/api/info', (req, res) => {
        res.json({
            success: true,
            data: {
                nom: 'API de Gestion de Pharmacie',
                version: '1.0.0',
                description: 'API complète pour la gestion des pharmacies, stocks, ventes et rapports',
                fonctionnalites: [
                    'Gestion des utilisateurs avec authentification JWT',
                    'Gestion des pharmacies et propriétaires',
                    'Catalogue de médicaments avec catégories',
                    'Gestion complète des stocks avec alertes',
                    'Système de ventes avec facturation',
                    'Génération automatique de rapports',
                    'Système de logs et audit complet',
                    'Alertes automatiques pour stocks faibles'
                ],
                endpoints_disponibles: [
                    '/api/auth/* - Authentification et gestion des comptes',
                    '/api/pharmacies/* - Gestion des pharmacies',
                    '/api/medicaments/* - Catalogue des médicaments',
                    '/api/categories/* - Catégories de médicaments',
                    '/api/stock/* - Gestion des stocks',
                    '/api/ventes/* - Système de ventes',
                    '/api/rapports/* - Génération de rapports',
                    '/api/logs/* - Consultation des logs'
                ]
            }
        });
    });

    // Enregistrer toutes les routes
    authRoutes(app);
    pharmacieRoutes(app);
    medicamentRoutes(app);
    categorieRoutes(app);
    stockRoutes(app);
    venteRoutes(app);
    rapportRoutes(app);
    alerteRoutes(app);
    
    // Routes pour les pharmacies de garde
    app.use('/api/garde', pharmacieGardeRoutes);
    app.use('/api/pharmacies/:pharmacie_id/garde', routesPharmacieSpecifique);

    // Route pour consulter les logs (admin seulement)
    app.get('/api/logs', 
        authenticateToken,
        authorizeRoles('admin'),
        loggerMiddleware('consultation', 'Consultation des logs système'),
        async (req, res) => {
            try {
                const { 
                    page = 1, 
                    limit = 50, 
                    action, 
                    niveau_log, 
                    utilisateur_id,
                    pharmacie_id,
                    date_debut,
                    date_fin 
                } = req.query;

                let filtre = {};
                
                if (action) filtre.action = action;
                if (niveau_log) filtre.niveau_log = niveau_log;
                if (utilisateur_id) filtre.utilisateur_id = utilisateur_id;
                if (pharmacie_id) filtre.pharmacie_id = pharmacie_id;
                
                if (date_debut || date_fin) {
                    filtre.created_date = {};
                    if (date_debut) filtre.created_date.$gte = new Date(date_debut);
                    if (date_fin) {
                        const dateFin = new Date(date_fin);
                        dateFin.setHours(23, 59, 59, 999);
                        filtre.created_date.$lte = dateFin;
                    }
                }

                const options = {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    sort: { created_date: -1 }
                };

                const logs = await Log.find(filtre)
                    .populate('utilisateur_id', 'nom prenom email')
                    .populate('pharmacie_id', 'nom')
                    .sort(options.sort)
                    .limit(options.limit * 1)
                    .skip((options.page - 1) * options.limit);

                const total = await Log.countDocuments(filtre);

                res.json({
                    success: true,
                    data: {
                        logs,
                        pagination: {
                            page: options.page,
                            limit: options.limit,
                            total,
                            pages: Math.ceil(total / options.limit)
                        }
                    }
                });
            } catch (error) {
                console.error('Erreur lors de la récupération des logs:', error);
                res.status(500).json({
                    success: false,
                    message: 'Erreur interne du serveur',
                    error: error.message
                });
            }
        }
    );

    // Route pour obtenir les statistiques globales (admin seulement)
    app.get('/api/statistiques/globales',
        authenticateToken,
        authorizeRoles('admin'),
        loggerMiddleware('consultation', 'Consultation des statistiques globales'),
        async (req, res) => {
            try {
                const { UtilisateurSchema } = await import('../models/utilisateurModel.js');
                const { PharmacieSchema } = await import('../models/pharmacieModel.js');
                const { MedicamentSchema } = await import('../models/medicamentModel.js');
                const { VenteSchema } = await import('../models/venteModel.js');
                const { StockSchema } = await import('../models/stockModel.js');

                const Utilisateur = mongoose.model('Utilisateur', UtilisateurSchema);
                const Pharmacie = mongoose.model('Pharmacie', PharmacieSchema);
                const Medicament = mongoose.model('Medicament', MedicamentSchema);
                const Vente = mongoose.model('Vente', VenteSchema);
                const Stock = mongoose.model('Stock', StockSchema);

                const statistiques = {
                    utilisateurs: {
                        total: await Utilisateur.countDocuments(),
                        actifs: await Utilisateur.countDocuments({ statut: 'actif' }),
                        par_role: await Utilisateur.aggregate([
                            { $group: { _id: '$role', count: { $sum: 1 } } }
                        ])
                    },
                    pharmacies: {
                        total: await Pharmacie.countDocuments(),
                        actives: await Pharmacie.countDocuments({ statut: 'active' })
                    },
                    medicaments: {
                        total: await Medicament.countDocuments(),
                        actifs: await Medicament.countDocuments({ statut: 'actif' })
                    },
                    ventes_aujourd_hui: await Vente.countDocuments({
                        date_vente: {
                            $gte: new Date(new Date().setHours(0, 0, 0, 0)),
                            $lt: new Date(new Date().setHours(23, 59, 59, 999))
                        }
                    }),
                    alertes_stock: await Stock.countDocuments({
                        statut_stock: { $in: ['faible', 'critique', 'rupture'] }
                    })
                };

                res.json({
                    success: true,
                    data: statistiques
                });
            } catch (error) {
                console.error('Erreur lors de la récupération des statistiques:', error);
                res.status(500).json({
                    success: false,
                    message: 'Erreur interne du serveur',
                    error: error.message
                });
            }
        }
    );

    // Middleware pour gérer les routes non trouvées
    app.use('*', (req, res) => {
        res.status(404).json({
            success: false,
            message: 'Route non trouvée',
            requested_route: req.originalUrl,
            method: req.method,
            available_routes: {
                authentication: '/api/auth/*',
                pharmacies: '/api/pharmacies/*', 
                medicaments: '/api/medicaments/*',
                categories: '/api/categories/*',
                stock: '/api/stock/* ou /api/pharmacies/:id/stock/*',
                ventes: '/api/ventes/* ou /api/pharmacies/:id/ventes/*',
                rapports: '/api/rapports/* ou /api/pharmacies/:id/rapports/*',
                alertes: '/api/alertes/* ou /api/pharmacies/:id/alertes/*',
                garde: '/api/garde/* ou /api/pharmacies/:id/garde/*',
                logs: '/api/logs',
                health: '/api/health',
                info: '/api/info'
            }
        });
    });

    // Middleware global de gestion d'erreurs
    app.use((error, req, res, next) => {
        console.error('Erreur globale:', error);
        
        // Log de l'erreur
        if (req.user) {
            Log.creerLog(req.user._id, 'erreur', `Erreur système: ${error.message}`, {
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                method: req.method,
                url: req.originalUrl,
                error: {
                    message: error.message,
                    stack: error.stack
                },
                level: 'error'
            }).catch(logError => {
                console.error('Erreur lors de la création du log d\'erreur:', logError);
            });
        }

        res.status(error.status || 500).json({
            success: false,
            message: error.message || 'Erreur interne du serveur',
            ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
        });
    });
};

export default routes;