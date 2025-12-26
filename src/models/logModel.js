import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const LogSchema = new Schema({
    utilisateur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'utilisateur est requis'
    },
    action: {
        type: String,
        required: 'L\'action est requise',
        enum: [
            'connexion',
            'deconnexion',
            'creation',
            'modification', 
            'suppression',
            'consultation',
            'vente',
            'commande',
            'alerte',
            'rapport',
            'stock_modification',
            'echec_connexion',
            'tentative_acces_non_autorise'
        ]
    },
    description: {
        type: String,
        required: 'La description est requise',
        trim: true
    },
    entite_type: {
        type: String,
        enum: ['Utilisateur', 'Pharmacie', 'Medicament', 'Vente', 'Commande', 'Stock', 'Rapport', 'Alerte', 'Fournisseur', 'Categorie'],
        required: false
    },
    entite_id: {
        type: Schema.Types.ObjectId,
        required: false
    },
    ip_address: {
        type: String,
        required: 'L\'adresse IP est requise',
        trim: true
    },
    user_agent: {
        type: String,
        trim: true
    },
    methode_http: {
        type: String,
        enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        required: false
    },
    url_endpoint: {
        type: String,
        trim: true
    },
    statut_http: {
        type: Number,
        min: 100,
        max: 599
    },
    duree_execution: {
        type: Number, // en millisecondes
        min: 0
    },
    donnees_avant: {
        type: Schema.Types.Mixed,
        required: false
    },
    donnees_apres: {
        type: Schema.Types.Mixed,
        required: false
    },
    erreur: {
        message: String,
        stack: String,
        code: String
    },
    niveau_log: {
        type: String,
        enum: ['info', 'warn', 'error', 'debug'],
        default: 'info'
    },
    session_id: {
        type: String,
        trim: true
    },
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: false
    },
    metadonnees: {
        type: Schema.Types.Mixed,
        required: false
    },
    created_date: {
        type: Date,
        default: Date.now,
        expires: 2592000 // Expire après 30 jours (30 * 24 * 60 * 60)
    }
});

// Méthode statique pour créer un log
LogSchema.statics.creerLog = function(utilisateurId, action, description, options = {}) {
    const logEntry = new this({
        utilisateur_id: utilisateurId,
        action,
        description,
        ip_address: options.ip || 'unknown',
        user_agent: options.userAgent,
        methode_http: options.method,
        url_endpoint: options.url,
        statut_http: options.statusCode,
        duree_execution: options.duration,
        entite_type: options.entityType,
        entite_id: options.entityId,
        donnees_avant: options.beforeData,
        donnees_apres: options.afterData,
        erreur: options.error,
        niveau_log: options.level || 'info',
        session_id: options.sessionId,
        pharmacie_id: options.pharmacieId,
        metadonnees: options.metadata
    });
    
    return logEntry.save();
};

// Index pour optimiser les recherches
LogSchema.index({ utilisateur_id: 1, created_date: -1 });
LogSchema.index({ action: 1, created_date: -1 });
LogSchema.index({ pharmacie_id: 1, created_date: -1 });
LogSchema.index({ niveau_log: 1 });
LogSchema.index({ created_date: -1 });
LogSchema.index({ ip_address: 1 });
LogSchema.index({ entite_type: 1, entite_id: 1 });