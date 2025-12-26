import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const StockSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'La pharmacie est requise'
    },
    medicament_id: {
        type: Schema.Types.ObjectId,
        ref: 'Medicament',
        required: 'Le médicament est requis'
    },
    quantite_disponible: {
        type: Number,
        required: 'La quantité disponible est requise',
        min: 0,
        default: 0
    },
    quantite_minimale: {
        type: Number,
        required: 'La quantité minimale est requise',
        min: 0,
        default: 10
    },
    quantite_maximale: {
        type: Number,
        required: false,
        min: 0
    },
    prix_achat: {
        type: Number,
        required: 'Le prix d\'achat est requis',
        min: 0
    },
    prix_vente: {
        type: Number,
        required: 'Le prix de vente est requis',
        min: 0
    },
    marge_beneficiaire: {
        type: Number,
        min: 0,
        max: 100
    },
    lot_numero: {
        type: String,
        trim: true
    },
    date_expiration: {
        type: Date,
        required: 'La date d\'expiration est requise'
    },
    date_reception: {
        type: Date,
        default: Date.now
    },
    fournisseur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Fournisseur'
    },
    statut_stock: {
        type: String,
        enum: ['disponible', 'faible', 'critique', 'rupture', 'périmé'],
        default: 'disponible'
    },
    emplacement: {
        rayon: String,
        etagere: String,
        position: String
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

// Méthodes du stock
StockSchema.methods.verifierNiveauStock = function() {
    if (this.quantite_disponible === 0) {
        this.statut_stock = 'rupture';
    } else if (this.quantite_disponible <= (this.quantite_minimale * 0.5)) {
        this.statut_stock = 'critique';
    } else if (this.quantite_disponible <= this.quantite_minimale) {
        this.statut_stock = 'faible';
    } else {
        this.statut_stock = 'disponible';
    }
    
    // Vérifier l'expiration
    const maintenant = new Date();
    const unMoisAvant = new Date();
    unMoisAvant.setMonth(maintenant.getMonth() + 1);
    
    if (this.date_expiration <= maintenant) {
        this.statut_stock = 'périmé';
    }
    
    return this.save();
};

StockSchema.methods.calculerMarge = function() {
    if (this.prix_achat && this.prix_vente) {
        this.marge_beneficiaire = ((this.prix_vente - this.prix_achat) / this.prix_achat) * 100;
        return this.marge_beneficiaire;
    }
    return 0;
};

// Index composé pour éviter les doublons
StockSchema.index({ pharmacie_id: 1, medicament_id: 1, lot_numero: 1 }, { unique: true });
StockSchema.index({ statut_stock: 1 });
StockSchema.index({ date_expiration: 1 });
StockSchema.index({ quantite_disponible: 1 });