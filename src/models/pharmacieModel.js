import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const PharmacieSchema = new Schema({
    nom: {
        type: String,
        required: 'Le nom de la pharmacie est requis',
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
    region: {
        type: String,
        required: 'La région est requise',
        trim: true
    },
    longitude: {
        type: Number,
        required: false
    },
    latitude: {
        type: Number,
        required: false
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
    proprietaire_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'Le propriétaire est requis'
    },
    statut: {
        type: String,
        enum: ['active', 'inactive', 'suspendue'],
        default: 'active'
    },
    horaires_ouverture: {
        lundi: { ouverture: String, fermeture: String },
        mardi: { ouverture: String, fermeture: String },
        mercredi: { ouverture: String, fermeture: String },
        jeudi: { ouverture: String, fermeture: String },
        vendredi: { ouverture: String, fermeture: String },
        samedi: { ouverture: String, fermeture: String },
        dimanche: { ouverture: String, fermeture: String }
    },
    licence_numero: {
        type: String,
        required: 'Le numéro de licence est requis',
        unique: true,
        trim: true
    },
    date_licence: {
        type: Date,
        required: 'La date de licence est requise'
    },
    
    // Nouveaux attributs intéressants
    rating_moyenne: {
        type: Number,
        min: 0,
        max: 5,
        default: 0
    },
    nombre_avis: {
        type: Number,
        default: 0
    },
    services_specialises: [{
        type: String,
        enum: [
            'vaccination',
            'conseil_dermato',
            'orthopédie',
            'homéopathie',
            'phytothérapie',
            'conseil_nutrition',
            'matériel_médical',
            'préparations_magistrales',
            'téléconsultation',
            'livraison_domicile'
        ]
    }],
    certifications: [{
        nom: String,
        organisme: String,
        date_obtention: Date,
        date_expiration: Date,
        numero_certification: String
    }],
    equipements: [{
        type: String,
        enum: [
            'automate_dispensation',
            'robot_préparation',
            'frigo_medicaments',
            'système_alarme',
            'caméras_surveillance',
            'défibrillateur',
            'tensiomètre',
            'balance_électronique'
        ]
    }],
    zone_desserte: {
        rayon_km: {
            type: Number,
            default: 5
        },
        quartiers_couverts: [String],
        code_postaux_dessertis: [String]
    },
    informations_parking: {
        places_disponibles: Number,
        parking_gratuit: Boolean,
        parking_pmr: Boolean,
        tarif_horaire: Number
    },
    accessibilite: {
        pmr_accessible: {
            type: Boolean,
            default: false
        },
        rampe_acces: Boolean,
        ascenseur: Boolean,
        toilettes_pmr: Boolean,
        signalétique_braille: Boolean
    },
    langues_parlees: [{
        type: String,
        enum: ['français', 'anglais', 'espagnol', 'arabe', 'italien', 'allemand', 'chinois', 'autre']
    }],
    moyens_paiement: [{
        type: String,
        enum: ['espèces', 'cb', 'american_express', 'chèque', 'virement', 'paypal', 'apple_pay', 'samsung_pay'],
        default: ['espèces', 'cb']
    }],
    site_web: {
        type: String,
        validate: {
            validator: function(v) {
                return !v || /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/.test(v);
            },
            message: 'URL du site web invalide'
        }
    },
    reseaux_sociaux: {
        facebook: String,
        instagram: String,
        twitter: String,
        linkedin: String
    },
    statistiques: {
        nombre_clients_reguliers: {
            type: Number,
            default: 0
        },
        chiffre_affaires_mensuel: {
            type: Number,
            default: 0
        },
        nombre_ordonnances_mensuelles: {
            type: Number,
            default: 0
        },
        taux_satisfaction: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
        }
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

// Méthodes de la pharmacie
PharmacieSchema.methods.gererStock = function() {
    // Logique pour gérer le stock
    return this.populate('stock');
};

PharmacieSchema.methods.genererRapport = function(type, periode) {
    // Logique pour générer des rapports
    // type: 'ventes', 'stock', 'commandes'
    // periode: 'jour', 'semaine', 'mois', 'annee'
};

PharmacieSchema.index({ proprietaire_id: 1 });
PharmacieSchema.index({ ville: 1, region: 1 });
PharmacieSchema.index({ statut: 1 });
// Index licence_numero déjà créé par unique: true