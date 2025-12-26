import mongoose from 'mongoose';

const Schema = mongoose.Schema;

const DetailCommandeSchema = new Schema({
    medicament_id: {
        type: Schema.Types.ObjectId,
        ref: 'Medicament',
        required: 'Le médicament est requis'
    },
    quantite: {
        type: Number,
        required: 'La quantité est requise',
        min: 1
    },
    prix_unitaire: {
        type: Number,
        required: 'Le prix unitaire est requis',
        min: 0
    },
    prix_total: {
        type: Number,
        required: false
    }
});

export const CommandeSchema = new Schema({
    numero_commande: {
        type: String,
        unique: true,
        required: 'Le numéro de commande est requis'
    },
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'La pharmacie est requise'
    },
    fournisseur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Fournisseur',
        required: 'Le fournisseur est requis'
    },
    details: [DetailCommandeSchema],
    montant_total: {
        type: Number,
        required: false,
        min: 0
    },
    statut: {
        type: String,
        enum: ['en_attente', 'confirmée', 'expédiée', 'livrée', 'annulée', 'partiellement_livrée'],
        default: 'en_attente'
    },
    date_commande: {
        type: Date,
        default: Date.now,
        required: 'La date de commande est requise'
    },
    date_livraison_prevue: {
        type: Date,
        required: false
    },
    date_livraison_effective: {
        type: Date,
        required: false
    },
    priorite: {
        type: String,
        enum: ['normale', 'urgente', 'critique'],
        default: 'normale'
    },
    type_commande: {
        type: String,
        enum: ['manuelle', 'automatique', 'urgence'],
        default: 'manuelle'
    },
    commentaires: {
        type: String,
        trim: true
    },
    bon_commande_url: {
        type: String,
        trim: true
    },
    utilisateur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'utilisateur créateur est requis'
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

// Générer automatiquement le numéro de commande
CommandeSchema.pre('save', async function(next) {
    if (!this.numero_commande) {
        const count = await this.constructor.countDocuments();
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        this.numero_commande = `CMD-${year}${month}-${String(count + 1).padStart(6, '0')}`;
    }
    next();
});

// Calculer le montant total avant sauvegarde
CommandeSchema.pre('save', function(next) {
    if (this.details && this.details.length > 0) {
        this.montant_total = this.details.reduce((total, detail) => {
            detail.prix_total = detail.quantite * detail.prix_unitaire;
            return total + detail.prix_total;
        }, 0);
    }
    next();
});

CommandeSchema.index({ pharmacie_id: 1 });
CommandeSchema.index({ fournisseur_id: 1 });
CommandeSchema.index({ statut: 1 });
CommandeSchema.index({ date_commande: -1 });
CommandeSchema.index({ priorite: 1 });