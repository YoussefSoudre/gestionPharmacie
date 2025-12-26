import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

// Configuration Swagger/OpenAPI
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'API Gestion de Pharmacie ',
            version: '1.0.0',
            description: `
## API complète de gestion de pharmacie avec notifications temps réel

Cette API offre un système complet de gestion pour les pharmacies incluant :

###  Fonctionnalités principales
- **Authentification sécurisée** avec JWT et gestion des rôles
- **Gestion des pharmacies** avec géolocalisation
- **Catalogue de médicaments** avec recherche avancée
- **Gestion intelligente du stock** avec alertes automatiques
- **Système de ventes** avec facturation
- **Pharmacies de garde** avec rotation automatique
- **Notifications temps réel** via WebSocket
- **Génération de rapports** automatisée
- **Audit trail** complet

### 🔌 WebSocket
Connectez-vous à \`ws://localhost:3000\` avec un token JWT pour recevoir des notifications en temps réel.

### 🗄️ Base de données
MongoDB accessible via Compass : \`mongodb://localhost:27017/pharmacy_management_db\`
            `,
            contact: {
                name: 'Support API',
                email: 'support@pharmacy-api.com'
            },
            license: {
                name: 'MIT',
                url: 'https://opensource.org/licenses/MIT'
            }
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Serveur de développement'
            },
            {
                url: 'ws://localhost:3000',
                description: 'WebSocket pour notifications temps réel'
            }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Token JWT obtenu lors de la connexion'
                }
            },
            schemas: {
                // Schémas de base
                Utilisateur: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string', example: '507f1f77bcf86cd799439011' },
                        nom: { type: 'string', example: 'Jean Dupont' },
                        email: { type: 'string', format: 'email', example: 'jean.dupont@email.com' },
                        telephone: { type: 'string', example: '+33123456789' },
                        role: { type: 'string', enum: ['admin', 'pharmacien', 'client', 'fournisseur'], example: 'pharmacien' },
                        statut: { type: 'string', enum: ['actif', 'inactif', 'suspendu'], example: 'actif' },
                        created_date: { type: 'string', format: 'date-time' },
                        derniere_connexion: { type: 'string', format: 'date-time' }
                    }
                },
                Pharmacie: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string', example: '507f1f77bcf86cd799439011' },
                        nom: { type: 'string', example: 'Pharmacie des Champs' },
                        adresse: { type: 'string', example: '123 Avenue des Champs-Élysées' },
                        ville: { type: 'string', example: 'Paris' },
                        code_postal: { type: 'string', example: '75008' },
                        telephone: { type: 'string', example: '+33145234567' },
                        email: { type: 'string', format: 'email' },
                        latitude: { type: 'number', format: 'float', example: 48.8566 },
                        longitude: { type: 'number', format: 'float', example: 2.3522 },
                        statut: { type: 'string', enum: ['active', 'inactive', 'suspendue'] },
                        licence_numero: { type: 'string', example: 'LIC-2024-001' }
                    }
                },
                Medicament: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string' },
                        nom: { type: 'string', example: 'Paracétamol' },
                        dci: { type: 'string', example: 'Paracétamol' },
                        forme: { type: 'string', example: 'Comprimé' },
                        dosage: { type: 'string', example: '500mg' },
                        prix_unitaire: { type: 'number', example: 2.50 },
                        prescription_requise: { type: 'boolean', example: false },
                        laboratoire: { type: 'string', example: 'Laboratoire ABC' },
                        code_cip: { type: 'string', example: '3400930000000' }
                    }
                },
                Stock: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string' },
                        medicament_id: { $ref: '#/components/schemas/Medicament' },
                        pharmacie_id: { $ref: '#/components/schemas/Pharmacie' },
                        quantite_actuelle: { type: 'integer', example: 150 },
                        quantite_min: { type: 'integer', example: 20 },
                        quantite_max: { type: 'integer', example: 500 },
                        seuil_alerte: { type: 'integer', example: 30 },
                        statut_stock: { type: 'string', enum: ['normal', 'faible', 'critique', 'rupture'] },
                        date_expiration: { type: 'string', format: 'date' }
                    }
                },
                PharmacieGarde: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string' },
                        pharmacie_id: { $ref: '#/components/schemas/Pharmacie' },
                        type_garde: { type: 'string', enum: ['normale', 'weekend', 'ferie', 'nuit', 'urgence'] },
                        date_debut: { type: 'string', format: 'date-time' },
                        date_fin: { type: 'string', format: 'date-time' },
                        heure_debut: { type: 'string', pattern: '^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$', example: '20:00' },
                        heure_fin: { type: 'string', pattern: '^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$', example: '08:00' },
                        statut: { type: 'string', enum: ['programmee', 'active', 'terminee', 'annulee'] },
                        zone_couverture: { type: 'string', example: 'Centre-ville' },
                        telephone_garde: { type: 'string', example: '+33145234567' }
                    }
                },
                Vente: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string' },
                        pharmacie_id: { $ref: '#/components/schemas/Pharmacie' },
                        client_id: { $ref: '#/components/schemas/Utilisateur' },
                        articles: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    medicament_id: { type: 'string' },
                                    quantite: { type: 'integer' },
                                    prix_unitaire: { type: 'number' },
                                    sous_total: { type: 'number' }
                                }
                            }
                        },
                        total: { type: 'number', example: 45.50 },
                        statut_paiement: { type: 'string', enum: ['en_attente', 'paye', 'annule'] }
                    }
                },
                Alerte: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string' },
                        type: { type: 'string', enum: ['stock_faible', 'stock_critique', 'expiration_proche', 'commande_en_retard'] },
                        priorite: { type: 'string', enum: ['normale', 'elevee', 'critique'] },
                        titre: { type: 'string', example: 'Stock critique' },
                        message: { type: 'string', example: 'Le stock de Paracétamol est critique (5 unités restantes)' },
                        pharmacie_id: { type: 'string' },
                        medicament_id: { type: 'string' },
                        statut: { type: 'string', enum: ['active', 'resolue', 'ignoree'] },
                        date_creation: { type: 'string', format: 'date-time' }
                    }
                },
                // Réponses API standardisées
                SuccessResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: true },
                        message: { type: 'string', example: 'Opération réussie' },
                        data: { type: 'object' }
                    }
                },
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        message: { type: 'string', example: 'Erreur lors de l\'opération' },
                        errors: {
                            type: 'array',
                            items: { type: 'string' }
                        }
                    }
                },
                PaginationResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: true },
                        data: { type: 'array', items: { type: 'object' } },
                        pagination: {
                            type: 'object',
                            properties: {
                                page: { type: 'integer', example: 1 },
                                limite: { type: 'integer', example: 10 },
                                total: { type: 'integer', example: 150 },
                                pages: { type: 'integer', example: 15 }
                            }
                        }
                    }
                },
                // Schémas WebSocket
                WebSocketNotification: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: 'notif_1634567890123_abc123def' },
                        type: { type: 'string', example: 'stock_faible' },
                        category: { type: 'string', enum: ['general', 'admin', 'pharmacien', 'user', 'critical'] },
                        data: { type: 'object' },
                        timestamp: { type: 'string', format: 'date-time' },
                        read: { type: 'boolean', example: false },
                        priority: { type: 'string', enum: ['normal', 'high'], example: 'normal' }
                    }
                }
            }
        },
        tags: [
            {
                name: 'Authentication',
                description: ' Gestion de l\'authentification et des utilisateurs'
            },
            {
                name: 'Pharmacies',
                description: ' Gestion des pharmacies et géolocalisation'
            },
            {
                name: 'Medicaments',
                description: ' Catalogue et gestion des médicaments'
            },
            {
                name: 'Stock',
                description: ' Gestion intelligente des stocks avec alertes'
            },
            {
                name: 'Ventes',
                description: ' Système de vente et facturation'
            },
            {
                name: 'Garde',
                description: ' Pharmacies de garde et rotations'
            },
            {
                name: 'Alertes',
                description: ' Système d\'alertes et notifications'
            },
            {
                name: 'Rapports',
                description: ' Génération et consultation de rapports'
            },
            {
                name: 'WebSocket',
                description: ' Notifications temps réel via WebSocket'
            },
            {
                name: 'Admin',
                description: ' Fonctionnalités d\'administration'
            }
        ]
    },
    apis: [
        './src/routes/*.js',
        './src/controllers/*.js',
        './src/models/*.js'
    ]
};

// Générer la spécification Swagger
const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Configuration Swagger UI avec thème personnalisé
const swaggerUiOptions = {
    customCss: `
        .swagger-ui .topbar { display: none; }
        .swagger-ui .info .title { color: #2c5aa0; }
        .swagger-ui .scheme-container { background: #f8f9fa; padding: 10px; border-radius: 5px; }
        .swagger-ui .auth-wrapper { background: #e7f3ff; padding: 15px; border-radius: 5px; }
        .swagger-ui .btn.authorize { background-color: #28a745; border-color: #28a745; }
        .swagger-ui .btn.execute { background-color: #007bff; border-color: #007bff; }
    `,
    customSiteTitle: "API Gestion Pharmacie - Documentation",
    customfavIcon: "/favicon-pharmacy.ico",
    swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        docExpansion: 'none',
        filter: true,
        showRequestHeaders: true,
        tryItOutEnabled: true
    }
};

export { swaggerSpec, swaggerUiOptions };

// Ajouter des exemples de documentation inline pour les routes
export const swaggerExamples = {
    // Exemples de requêtes d'authentification
    loginRequest: {
        email: "admin@pharmacy.com",
        mot_de_passe: "password123"
    },
    
    registerRequest: {
        nom: "Jean Dupont",
        email: "jean.dupont@email.com",
        telephone: "+33123456789",
        mot_de_passe: "motdepasse123",
        role: "pharmacien"
    },
    
    // Exemples de réponses
    loginResponse: {
        success: true,
        message: "Connexion réussie",
        data: {
            token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
            utilisateur: {
                id: "507f1f77bcf86cd799439011",
                nom: "Jean Dupont",
                email: "jean.dupont@email.com",
                role: "pharmacien"
            },
            expires_at: "2024-11-01T12:00:00.000Z"
        }
    },
    
    // Exemples WebSocket
    socketConnection: {
        event: 'connection',
        auth: {
            token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
        }
    },
    
    socketNotification: {
        id: "notif_1634567890123_abc123def",
        type: "stock_faible",
        category: "pharmacien",
        data: {
            medicament: "Paracétamol 500mg",
            pharmacie: "Pharmacie des Champs",
            quantite_actuelle: 15,
            seuil_alerte: 20
        },
        timestamp: "2024-10-24T14:30:00.000Z",
        read: false,
        priority: "normal"
    }
};