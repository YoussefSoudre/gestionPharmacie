import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const AlerteSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'La pharmacie est requise'
    },
    medicament_id: {
        type: Schema.Types.ObjectId,
        ref: 'Medicament',
        required: false // Peut être null pour les alertes générales
    },
    type_alerte: {
        type: String,
        enum: ['stock_faible', 'stock_critique', 'rupture_stock', 'expiration_proche', 'medicament_expire', 'commande_urgente', 'paiement_retard', 'generale'],
        required: 'Le type d\'alerte est requis'
    },
    message: {
        type: String,
        required: 'Le message est requis',
        trim: true
    },
    niveau_priorite: {
        type: String,
        enum: ['faible', 'moyenne', 'haute', 'critique'],
        default: 'moyenne'
    },
    statut: {
        type: String,
        enum: ['active', 'traitée', 'ignorée', 'résolue'],
        default: 'active'
    },
    date_creation: {
        type: Date,
        default: Date.now
    },
    date_traitement: {
        type: Date,
        required: false
    },
    traite_par: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: false
    },
    actions_suggeres: [{
        type: String,
        trim: true
    }],
    donnees_contexte: {
        quantite_actuelle: Number,
        quantite_minimale: Number,
        date_expiration: Date,
        montant_impaye: Number,
        jours_retard: Number
    },
    notification_envoyee: {
        type: Boolean,
        default: false
    },
    rappel_programme: {
        type: Date,
        required: false
    },
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    }
});

AlerteSchema.index({ pharmacie_id: 1 });
AlerteSchema.index({ type_alerte: 1 });
AlerteSchema.index({ statut: 1 });
AlerteSchema.index({ niveau_priorite: 1 });
AlerteSchema.index({ date_creation: -1 });