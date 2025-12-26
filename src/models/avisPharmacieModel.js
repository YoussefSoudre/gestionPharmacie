import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les avis clients sur les pharmacies
const AvisPharmacieSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'L\'ID de la pharmacie est requis'
    },
    client_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'ID du client est requis'
    },
    
    // Note globale
    note_globale: {
        type: Number,
        required: 'La note globale est requise',
        min: 1,
        max: 5
    },
    
    // Notes détaillées
    notes_detail: {
        accueil: {
            type: Number,
            min: 1,
            max: 5
        },
        conseil: {
            type: Number,
            min: 1,
            max: 5
        },
        rapidite: {
            type: Number,
            min: 1,
            max: 5
        },
        proprete: {
            type: Number,
            min: 1,
            max: 5
        },
        prix: {
            type: Number,
            min: 1,
            max: 5
        },
        disponibilite_medicaments: {
            type: Number,
            min: 1,
            max: 5
        }
    },
    
    // Commentaire textuel
    commentaire: {
        type: String,
        trim: true,
        maxlength: 1000
    },
    
    // Recommandation
    recommande: {
        type: Boolean,
        default: true
    },
    
    // Tags pour catégoriser l'avis
    tags: [{
        type: String,
        enum: [
            'excellent_conseil',
            'personnel_sympa',
            'service_rapide',
            'bon_prix',
            'medicaments_disponibles',
            'parking_facile',
            'horaires_pratiques',
            'bien_situe',
            'service_lent',
            'personnel_desagreable',
            'prix_eleves',
            'medicaments_indisponibles',
            'attente_longue'
        ]
    }],
    
    // Informations sur l'achat
    achat_info: {
        date_achat: Date,
        montant_approximatif: Number,
        type_achat: {
            type: String,
            enum: ['ordonnance', 'conseil', 'parapharmacie', 'urgence']
        }
    },
    
    // Statut de l'avis
    statut: {
        type: String,
        enum: ['en_attente', 'publie', 'modere', 'rejete'],
        default: 'en_attente'
    },
    
    // Modération
    moderation: {
        modere_par: {
            type: Schema.Types.ObjectId,
            ref: 'Utilisateur'
        },
        date_moderation: Date,
        raison_rejet: String
    },
    
    // Réponse de la pharmacie
    reponse_pharmacie: {
        contenu: {
            type: String,
            maxlength: 500
        },
        date_reponse: Date,
        auteur: {
            type: Schema.Types.ObjectId,
            ref: 'Utilisateur'
        }
    },
    
    // Utilité de l'avis (votes des autres utilisateurs)
    votes_utilite: {
        utile: {
            type: Number,
            default: 0
        },
        pas_utile: {
            type: Number,
            default: 0
        },
        voters: [{
            user_id: {
                type: Schema.Types.ObjectId,
                ref: 'Utilisateur'
            },
            vote: {
                type: String,
                enum: ['utile', 'pas_utile']
            }
        }]
    },
    
    // Métadonnées
    ip_address: String,
    user_agent: String,
    langue: {
        type: String,
        default: 'fr'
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

// Middleware pour mettre à jour la date de modification
AvisPharmacieSchema.pre('save', function(next) {
    this.updated_date = new Date();
    next();
});

// Empêcher les avis multiples du même client pour la même pharmacie
AvisPharmacieSchema.index({ pharmacie_id: 1, client_id: 1 }, { unique: true });

// Index pour les performances
AvisPharmacieSchema.index({ pharmacie_id: 1, statut: 1 });
AvisPharmacieSchema.index({ note_globale: 1 });
AvisPharmacieSchema.index({ created_date: -1 });

// Méthodes du schéma
AvisPharmacieSchema.methods.publier = function() {
    this.statut = 'publie';
    return this.save();
};

AvisPharmacieSchema.methods.rejeter = function(raison, moderateur_id) {
    this.statut = 'rejete';
    this.moderation.modere_par = moderateur_id;
    this.moderation.date_moderation = new Date();
    this.moderation.raison_rejet = raison;
    return this.save();
};

AvisPharmacieSchema.methods.ajouterReponse = function(contenu, auteur_id) {
    this.reponse_pharmacie = {
        contenu,
        date_reponse: new Date(),
        auteur: auteur_id
    };
    return this.save();
};

// Méthodes statiques
AvisPharmacieSchema.statics.calculerMoyennePharmmacie = async function(pharmacie_id) {
    const result = await this.aggregate([
        { $match: { pharmacie_id: mongoose.Types.ObjectId(pharmacie_id), statut: 'publie' } },
        {
            $group: {
                _id: null,
                moyenne: { $avg: '$note_globale' },
                total: { $sum: 1 },
                detail_accueil: { $avg: '$notes_detail.accueil' },
                detail_conseil: { $avg: '$notes_detail.conseil' },
                detail_rapidite: { $avg: '$notes_detail.rapidite' },
                detail_proprete: { $avg: '$notes_detail.proprete' },
                detail_prix: { $avg: '$notes_detail.prix' },
                detail_disponibilite: { $avg: '$notes_detail.disponibilite_medicaments' }
            }
        }
    ]);
    
    return result[0] || { moyenne: 0, total: 0 };
};

AvisPharmacieSchema.statics.obtenirAvisRecents = function(limit = 10) {
    return this.find({ statut: 'publie' })
        .populate('pharmacie_id', 'nom ville')
        .populate('client_id', 'nom')
        .sort({ created_date: -1 })
        .limit(limit);
};

export default mongoose.model('AvisPharmmacie', AvisPharmacieSchema);