import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const FournisseurSchema = new Schema({
    nom: {
        type: String,
        required: 'Le nom du fournisseur est requis',
        trim: true
    },
    adresse: {
        type: String,
        required: 'L\'adresse est requise',
        trim: true
    },
    ville: {
        type: String,
        required: 'La ville est requise',
        trim: true
    },
    pays: {
        type: String,
        required: 'Le pays est requis',
        trim: true
    },
    telephone: {
        type: String,
        required: 'Le téléphone est requis',
        trim: true
    },
    email: {
        type: String,
        required: 'L\'email est requis',
        lowercase: true,
        trim: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Email invalide']
    },
    contact_principal: {
        nom: {
            type: String,
            trim: true
        },
        telephone: {
            type: String,
            trim: true
        },
        email: {
            type: String,
            lowercase: true,
            trim: true
        },
        poste: {
            type: String,
            trim: true
        }
    },
    numero_registre: {
        type: String,
        unique: true,
        trim: true
    },
    numero_tva: {
        type: String,
        trim: true
    },
    conditions_paiement: {
        delai_paiement: {
            type: Number,
            default: 30 // jours
        },
        mode_paiement_prefere: {
            type: String,
            enum: ['virement', 'cheque', 'especes', 'carte_bancaire'],
            default: 'virement'
        },
        remise_accordee: {
            type: Number,
            default: 0,
            min: 0,
            max: 100
        }
    },
    specialites: [{
        type: String,
        trim: true
    }],
    zone_livraison: [{
        type: String,
        trim: true
    }],
    delai_livraison_moyen: {
        type: Number,
        default: 7 // jours
    },
    statut: {
        type: String,
        enum: ['actif', 'inactif', 'suspendu'],
        default: 'actif'
    },
    note_evaluation: {
        type: Number,
        min: 1,
        max: 5,
        default: 3
    },
    commentaires_evaluation: {
        type: String,
        trim: true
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

FournisseurSchema.index({ nom: 1 });
FournisseurSchema.index({ statut: 1 });
FournisseurSchema.index({ specialites: 1 });
FournisseurSchema.index({ zone_livraison: 1 });