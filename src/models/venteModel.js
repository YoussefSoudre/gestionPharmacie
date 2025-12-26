import mongoose from 'mongoose';

const Schema = mongoose.Schema;

const DetailVenteSchema = new Schema({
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
    },
    remise: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
    },
    taux_tva: {
        type: Number,
        default: 20,
        min: 0,
        max: 100
    },
    lot_numero: {
        type: String,
        trim: true
    }
});

export const VenteSchema = new Schema({
    numero_facture: {
        type: String,
        unique: true,
        required: 'Le numéro de facture est requis'
    },
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'La pharmacie est requise'
    },
    client_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: false // Peut être null pour vente sans compte client
    },
    client_nom: {
        type: String,
        trim: true // Pour les clients sans compte
    },
    client_telephone: {
        type: String,
        trim: true // Pour les clients sans compte
    },
    details: [DetailVenteSchema],
    montant_ht: {
        type: Number,
        required: false,
        min: 0
    },
    montant_tva: {
        type: Number,
        required: false,
        min: 0
    },
    montant_total: {
        type: Number,
        required: false,
        min: 0
    },
    remise_globale: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
    },
    mode_paiement: {
        type: String,
        enum: ['especes', 'carte_bancaire', 'cheque', 'virement', 'credit'],
        default: 'especes'
    },
    statut_paiement: {
        type: String,
        enum: ['payé', 'partiellement_payé', 'impayé', 'remboursé'],
        default: 'payé'
    },
    montant_paye: {
        type: Number,
        default: 0,
        min: 0
    },
    montant_restant: {
        type: Number,
        default: 0,
        min: 0
    },
    date_vente: {
        type: Date,
        default: Date.now,
        required: 'La date de vente est requise'
    },
    date_echeance: {
        type: Date,
        required: false // Pour les ventes à crédit
    },
    prescription_id: {
        type: String,
        trim: true // Référence à une ordonnance si applicable
    },
    vendeur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'Le vendeur est requis'
    },
    commentaires: {
        type: String,
        trim: true
    },
    facture_url: {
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

// Générer automatiquement le numéro de facture
VenteSchema.pre('save', async function(next) {
    if (!this.numero_facture) {
        const count = await this.constructor.countDocuments();
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        this.numero_facture = `FAC-${year}${month}-${String(count + 1).padStart(6, '0')}`;
    }
    next();
});

// Calculer les montants avant sauvegarde
VenteSchema.pre('save', function(next) {
    if (this.details && this.details.length > 0) {
        let montantHT = 0;
        let montantTVA = 0;
        
        this.details.forEach(detail => {
            const prixAvecRemise = detail.prix_unitaire * (1 - detail.remise / 100);
            detail.prix_total = detail.quantite * prixAvecRemise;
            
            const tvaDetail = detail.prix_total * (detail.taux_tva / 100);
            montantHT += detail.prix_total;
            montantTVA += tvaDetail;
        });
        
        // Appliquer la remise globale
        if (this.remise_globale > 0) {
            montantHT = montantHT * (1 - this.remise_globale / 100);
            montantTVA = montantTVA * (1 - this.remise_globale / 100);
        }
        
        this.montant_ht = montantHT;
        this.montant_tva = montantTVA;
        this.montant_total = montantHT + montantTVA;
        
        // Calculer le montant restant
        this.montant_restant = this.montant_total - this.montant_paye;
        
        // Mettre à jour le statut de paiement
        if (this.montant_paye === 0) {
            this.statut_paiement = 'impayé';
        } else if (this.montant_paye >= this.montant_total) {
            this.statut_paiement = 'payé';
            this.montant_restant = 0;
        } else {
            this.statut_paiement = 'partiellement_payé';
        }
    }
    next();
});

VenteSchema.index({ pharmacie_id: 1 });
VenteSchema.index({ client_id: 1 });
VenteSchema.index({ vendeur_id: 1 });
VenteSchema.index({ date_vente: -1 });
VenteSchema.index({ statut_paiement: 1 });
VenteSchema.index({ mode_paiement: 1 });