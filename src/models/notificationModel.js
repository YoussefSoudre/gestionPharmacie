import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les notifications en temps réel
const NotificationSchema = new Schema({
    // Destinataire de la notification
    destinataire: {
        user_id: {
            type: Schema.Types.ObjectId,
            ref: 'Utilisateur'
        },
        role_cible: {
            type: String,
            enum: ['admin', 'pharmacien', 'client', 'fournisseur', 'tous']
        },
        pharmacie_id: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        }
    },
    
    // Contenu de la notification
    type: {
        type: String,
        required: 'Le type de notification est requis',
        enum: [
            'stock_faible',
            'stock_critique',
            'rupture_stock',
            'expiration_proche',
            'nouvelle_commande',
            'commande_livree',
            'garde_assignee',
            'garde_changement',
            'vente_importante',
            'alerte_securite',
            'nouveau_medicament',
            'modification_prix',
            'avis_client',
            'maintenance_systeme',
            'rappel_medicament',
            'promotion_active',
            'formation_disponible'
        ]
    },
    
    priorite: {
        type: String,
        enum: ['faible', 'normale', 'elevee', 'critique'],
        default: 'normale'
    },
    
    titre: {
        type: String,
        required: 'Le titre est requis',
        maxlength: 100
    },
    
    message: {
        type: String,
        required: 'Le message est requis',
        maxlength: 500
    },
    
    // Données supplémentaires selon le type
    donnees_contexte: {
        medicament_id: {
            type: Schema.Types.ObjectId,
            ref: 'Medicament'
        },
        stock_id: {
            type: Schema.Types.ObjectId,
            ref: 'Stock'
        },
        commande_id: {
            type: Schema.Types.ObjectId,
            ref: 'Commande'
        },
        vente_id: {
            type: Schema.Types.ObjectId,
            ref: 'Vente'
        },
        garde_id: {
            type: Schema.Types.ObjectId,
            ref: 'PharmacieGarde'
        },
        quantite: Number,
        montant: Number,
        date_limite: Date,
        url_action: String
    },
    
    // Actions possibles
    actions: [{
        libelle: String,
        type: {
            type: String,
            enum: ['url', 'api_call', 'modal', 'confirmation']
        },
        url: String,
        methode: String,
        data: Schema.Types.Mixed
    }],
    
    // Canaux de diffusion
    canaux: [{
        type: String,
        enum: ['websocket', 'email', 'sms', 'push_notification'],
        statut: {
            type: String,
            enum: ['en_attente', 'envoye', 'echec'],
            default: 'en_attente'
        },
        date_envoi: Date,
        details_echec: String
    }],
    
    // Statut de lecture
    statut_lecture: {
        lu: {
            type: Boolean,
            default: false
        },
        date_lecture: Date,
        accuse_reception: {
            type: Boolean,
            default: false
        },
        date_accuse: Date
    },
    
    // Gestion des répétitions
    recurrence: {
        active: {
            type: Boolean,
            default: false
        },
        frequence: {
            type: String,
            enum: ['quotidienne', 'hebdomadaire', 'mensuelle']
        },
        prochaine_execution: Date,
        nombre_repetitions: Number,
        repetitions_effectuees: {
            type: Number,
            default: 0
        }
    },
    
    // Conditions d'affichage
    conditions_affichage: {
        date_debut: Date,
        date_fin: Date,
        jours_semaine: [{
            type: String,
            enum: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
        }],
        heures_affichage: {
            debut: String,
            fin: String
        }
    },
    
    // Métadonnées
    expediteur: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur'
    },
    
    source: {
        type: String,
        enum: ['systeme', 'utilisateur', 'alerte_automatique', 'integration_externe'],
        default: 'systeme'
    },
    
    tags: [String],
    
    // Géolocalisation pour notifications locales
    geolocalisation: {
        latitude: Number,
        longitude: Number,
        rayon_km: Number,
        adresse: String
    },
    
    // Statistiques
    statistiques: {
        nombre_vues: {
            type: Number,
            default: 0
        },
        taux_clic: {
            type: Number,
            default: 0
        },
        temps_lecture_moyen: Number,
        interactions: [{
            type_interaction: String,
            timestamp: Date,
            user_id: {
                type: Schema.Types.ObjectId,
                ref: 'Utilisateur'
            }
        }]
    },
    
    created_date: {
        type: Date,
        default: Date.now
    },
    
    expires_at: {
        type: Date
    }
});

// Middleware pour définir la date d'expiration par défaut
NotificationSchema.pre('save', function(next) {
    if (!this.expires_at) {
        // Expiration par défaut selon la priorité
        const durees = {
            'faible': 7 * 24 * 60 * 60 * 1000,    // 7 jours
            'normale': 14 * 24 * 60 * 60 * 1000,   // 14 jours
            'elevee': 30 * 24 * 60 * 60 * 1000,    // 30 jours
            'critique': 90 * 24 * 60 * 60 * 1000   // 90 jours
        };
        this.expires_at = new Date(Date.now() + durees[this.priorite]);
    }
    next();
});

// Index pour les performances
NotificationSchema.index({ 'destinataire.user_id': 1, 'statut_lecture.lu': 1 });
NotificationSchema.index({ 'destinataire.role_cible': 1, created_date: -1 });
NotificationSchema.index({ 'destinataire.pharmacie_id': 1, type: 1 });
NotificationSchema.index({ priorite: 1, created_date: -1 });
NotificationSchema.index({ type: 1, source: 1 });
// Index TTL pour expiration automatique
NotificationSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

// Méthodes du schéma
NotificationSchema.methods.marquerCommeLue = function(user_id) {
    this.statut_lecture.lu = true;
    this.statut_lecture.date_lecture = new Date();
    this.statistiques.nombre_vues += 1;
    
    // Ajouter l'interaction
    this.statistiques.interactions.push({
        type_interaction: 'lecture',
        timestamp: new Date(),
        user_id: user_id
    });
    
    return this.save();
};

NotificationSchema.methods.ajouterInteraction = function(type, user_id, donnees_supplementaires = {}) {
    this.statistiques.interactions.push({
        type_interaction: type,
        timestamp: new Date(),
        user_id: user_id,
        ...donnees_supplementaires
    });
    
    if (type === 'clic') {
        this.statistiques.taux_clic += 1;
    }
    
    return this.save();
};

// Méthodes statiques
NotificationSchema.statics.creerNotificationSysteme = function(type, destinataire, donnees) {
    const notification = new this({
        type,
        destinataire,
        source: 'systeme',
        ...donnees
    });
    
    return notification.save();
};

NotificationSchema.statics.obtenirNonLues = function(user_id, limite = 50) {
    return this.find({
        $or: [
            { 'destinataire.user_id': user_id },
            { 'destinataire.role_cible': 'tous' }
        ],
        'statut_lecture.lu': false,
        $or: [
            { expires_at: { $gt: new Date() } },
            { expires_at: { $exists: false } }
        ]
    })
    .sort({ priorite: -1, created_date: -1 })
    .limit(limite)
    .populate('expediteur', 'nom email')
    .populate('donnees_contexte.medicament_id', 'nom_commercial')
    .populate('donnees_contexte.pharmacie_id', 'nom');
};

NotificationSchema.statics.supprimerExpirees = function() {
    return this.deleteMany({
        expires_at: { $lt: new Date() }
    });
};

NotificationSchema.statics.obtenirStatistiques = function(date_debut, date_fin) {
    return this.aggregate([
        {
            $match: {
                created_date: {
                    $gte: new Date(date_debut),
                    $lte: new Date(date_fin)
                }
            }
        },
        {
            $group: {
                _id: {
                    type: '$type',
                    priorite: '$priorite'
                },
                total: { $sum: 1 },
                lues: {
                    $sum: { $cond: ['$statut_lecture.lu', 1, 0] }
                },
                taux_lecture: {
                    $avg: { $cond: ['$statut_lecture.lu', 1, 0] }
                },
                temps_lecture_moyen: { $avg: '$statistiques.temps_lecture_moyen' }
            }
        }
    ]);
};

export default mongoose.model('Notification', NotificationSchema);