import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const MedicamentSchema = new Schema({
    nom_commercial: {
        type: String,
        required: 'Le nom commercial est requis',
        trim: true
    },
    nom_scientifique: {
        type: String,
        required: 'Le nom scientifique est requis',
        trim: true
    },
    dosage: {
        type: String,
        required: 'Le dosage est requis',
        trim: true
    },
    forme: {
        type: String,
        required: 'La forme est requise',
        enum: ['comprimé', 'gélule', 'sirop', 'injection', 'crème', 'pommade', 'gouttes', 'spray', 'suppositoire', 'autre'],
        trim: true
    },
    fabricant: {
        type: String,
        required: 'Le fabricant est requis',
        trim: true
    },
    categorie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Categorie',
        required: 'La catégorie est requise'
    },
    code_barre: {
        type: String,
        unique: true,
        sparse: true,
        trim: true
    },
    dci: {
        type: String,
        trim: true
    },
    classe_therapeutique: {
        type: String,
        trim: true
    },
    voie_administration: {
        type: String,
        enum: ['orale', 'injectable', 'topique', 'nasale', 'oculaire', 'auriculaire', 'rectale', 'vaginale', 'inhalation'],
        trim: true
    },
    contre_indications: [{
        type: String,
        trim: true
    }],
    effets_secondaires: [{
        type: String,
        trim: true
    }],
    interactions: [{
        medicament: String,
        description: String
    }],
    conditions_conservation: {
        temperature_min: Number,
        temperature_max: Number,
        humidite_max: Number,
        conditions_speciales: String
    },
    prescription_requise: {
        type: Boolean,
        default: false
    },
    statut: {
        type: String,
        enum: ['actif', 'inactif', 'discontinué'],
        default: 'actif'
    },
    
    // Nouveaux attributs enrichis
    popularite: {
        nombre_ventes_totales: {
            type: Number,
            default: 0
        },
        note_moyenne_efficacite: {
            type: Number,
            min: 0,
            max: 5,
            default: 0
        },
        nombre_avis: {
            type: Number,
            default: 0
        }
    },
    informations_commerciales: {
        prix_public_conseille: Number,
        taux_remboursement: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
        },
        base_remboursement: Number,
        participation_forfaitaire: {
            type: Number,
            default: 0
        },
        franchise_medicale: {
            type: Number,
            default: 0
        }
    },
    alternatives: [{
        medicament_id: {
            type: Schema.Types.ObjectId,
            ref: 'Medicament'
        },
        type_alternative: {
            type: String,
            enum: ['generique', 'biosimilaire', 'equivalent_therapeutique', 'substitution_possible']
        },
        difference_prix: Number
    }],
    informations_cliniques: {
        classe_therapeutique: String,
        sous_classe_therapeutique: String,
        mecanisme_action: String,
        duree_traitement_typique: String,
        surveillance_requise: [String],
        populations_risque: [String]
    },
    donnees_pharmacocinetiques: {
        voie_administration: [String],
        absorption: String,
        distribution: String,
        metabolisme: String,
        elimination: String,
        demi_vie: String
    },
    packaging: {
        taille_boite: String,
        nombre_unites: Number,
        conditionnement_primaire: String,
        conditionnement_secondaire: String,
        dispositif_administration: String
    },
    traçabilité: {
        numero_lot_actuel: String,
        date_fabrication: Date,
        date_peremption: Date,
        pays_origine: String,
        site_fabrication: String
    },
    alertes_sanitaires: [{
        type_alerte: {
            type: String,
            enum: ['rappel_lot', 'rupture_stock', 'effet_indesirable', 'modification_rcp', 'autre']
        },
        description: String,
        date_alerte: Date,
        organisme_emetteur: String,
        niveau_urgence: {
            type: String,
            enum: ['faible', 'modere', 'eleve', 'critique']
        },
        statut: {
            type: String,
            enum: ['active', 'resolue', 'archivee'],
            default: 'active'
        }
    }],
    documentation: {
        resume_caracteristiques_produit: String,
        url_rcp: String,
        notice_patient: String,
        url_notice: String,
        etudes_cliniques: [{
            titre: String,
            url: String,
            date_publication: Date
        }]
    },
    marketing_info: {
        campagnes_actives: Boolean,
        remises_disponibles: [{
            type_remise: String,
            valeur: Number,
            date_debut: Date,
            date_fin: Date,
            conditions: String
        }],
        programme_fidelite: Boolean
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

// Index pour recherche rapide
MedicamentSchema.index({ nom_commercial: 'text', nom_scientifique: 'text', dci: 'text' });
MedicamentSchema.index({ categorie_id: 1 });
MedicamentSchema.index({ fabricant: 1 });
MedicamentSchema.index({ statut: 1 });
MedicamentSchema.index({ code_barre: 1 });