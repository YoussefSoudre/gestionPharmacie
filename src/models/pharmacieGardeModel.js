import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour la gestion des pharmacies de garde
const PharmacieGardeSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'L\'ID de la pharmacie est requis'
    },
    
    // Type de garde
    type_garde: {
        type: String,
        enum: ['normale', 'weekend', 'ferie', 'nuit', 'urgence'],
        required: 'Le type de garde est requis'
    },
    
    // Période de garde
    date_debut: {
        type: Date,
        required: 'La date de début est requise'
    },
    date_fin: {
        type: Date,
        required: 'La date de fin est requise'
    },
    
    // Heures de garde
    heure_debut: {
        type: String,
        required: 'L\'heure de début est requise',
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Format d\'heure invalide (HH:MM)']
    },
    heure_fin: {
        type: String,
        required: 'L\'heure de fin est requise',
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Format d\'heure invalide (HH:MM)']
    },
    
    // Statut de la garde
    statut: {
        type: String,
        enum: ['programmee', 'active', 'terminee', 'annulee'],
        default: 'programmee'
    },
    
    // Zone de couverture
    zone_couverture: {
        type: String,
        required: 'La zone de couverture est requise',
        trim: true
    },
    
    // Priorité (pour la rotation automatique)
    priorite: {
        type: Number,
        min: 1,
        max: 10,
        default: 5
    },
    
    // Téléphone d'urgence pendant la garde
    telephone_garde: {
        type: String,
        required: 'Le téléphone de garde est requis',
        trim: true
    },
    
    // Notes spéciales
    notes: {
        type: String,
        trim: true,
        maxlength: 500
    },
    
    // Assigné automatiquement ou manuellement
    assignation_automatique: {
        type: Boolean,
        default: true
    },
    
    // Utilisateur qui a assigné (si assignation manuelle)
    assigne_par: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur'
    },
    
    // Pharmacies de remplacement en cas d'urgence
    pharmacies_remplacement: [{
        pharmacie_id: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        },
        ordre_priorite: {
            type: Number,
            min: 1,
            max: 5
        }
    }],
    
    // Historique des changements
    historique_modifications: [{
        modification_par: {
            type: Schema.Types.ObjectId,
            ref: 'Utilisateur'
        },
        date_modification: {
            type: Date,
            default: Date.now
        },
        type_modification: {
            type: String,
            enum: ['creation', 'modification', 'annulation', 'remplacement']
        },
        description: String
    }],
    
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
PharmacieGardeSchema.pre('save', function(next) {
    this.updated_date = new Date();
    next();
});

// Validation personnalisée : date_fin après date_debut
PharmacieGardeSchema.path('date_fin').validate(function(value) {
    return value > this.date_debut;
}, 'La date de fin doit être postérieure à la date de début');

// Validation personnalisée : pas de chevauchement pour la même pharmacie
PharmacieGardeSchema.pre('save', async function(next) {
    if (this.isNew || this.isModified('date_debut') || this.isModified('date_fin')) {
        const chevauchement = await this.constructor.findOne({
            _id: { $ne: this._id },
            pharmacie_id: this.pharmacie_id,
            statut: { $in: ['programmee', 'active'] },
            $or: [
                {
                    date_debut: { $lt: this.date_fin },
                    date_fin: { $gt: this.date_debut }
                }
            ]
        });
        
        if (chevauchement) {
            next(new Error('Cette pharmacie a déjà une garde programmée sur cette période'));
        }
    }
    next();
});

// Méthodes du schéma
PharmacieGardeSchema.methods.estActive = function() {
    const maintenant = new Date();
    return this.statut === 'active' && 
           maintenant >= this.date_debut && 
           maintenant <= this.date_fin;
};

PharmacieGardeSchema.methods.demarrerGarde = function() {
    this.statut = 'active';
    this.historique_modifications.push({
        type_modification: 'modification',
        description: 'Garde démarrée'
    });
    return this.save();
};

PharmacieGardeSchema.methods.terminerGarde = function() {
    this.statut = 'terminee';
    this.historique_modifications.push({
        type_modification: 'modification',
        description: 'Garde terminée'
    });
    return this.save();
};

PharmacieGardeSchema.methods.annulerGarde = function(raison, utilisateur_id) {
    this.statut = 'annulee';
    this.historique_modifications.push({
        modification_par: utilisateur_id,
        type_modification: 'annulation',
        description: `Garde annulée: ${raison}`
    });
    return this.save();
};

// Méthodes statiques
PharmacieGardeSchema.statics.trouverGardeActive = function(zone) {
    const maintenant = new Date();
    return this.find({
        statut: 'active',
        zone_couverture: zone,
        date_debut: { $lte: maintenant },
        date_fin: { $gte: maintenant }
    }).populate('pharmacie_id');
};

PharmacieGardeSchema.statics.trouverProchaineGarde = function(zone) {
    const maintenant = new Date();
    return this.findOne({
        statut: 'programmee',
        zone_couverture: zone,
        date_debut: { $gt: maintenant }
    })
    .sort('date_debut')
    .populate('pharmacie_id');
};

PharmacieGardeSchema.statics.genererPlanningAutomatique = async function(zone, date_debut, date_fin) {
    // Récupérer toutes les pharmacies de la zone
    const Pharmacie = mongoose.model('Pharmacie');
    const pharmacies = await Pharmacie.find({
        ville: zone,
        statut: 'active'
    });
    
    if (pharmacies.length === 0) {
        throw new Error('Aucune pharmacie active trouvée dans cette zone');
    }
    
    const planning = [];
    let pharmacieIndex = 0;
    let dateActuelle = new Date(date_debut);
    
    while (dateActuelle < date_fin) {
        const dateFinGarde = new Date(dateActuelle);
        dateFinGarde.setDate(dateFinGarde.getDate() + 7); // Garde d'une semaine
        
        if (dateFinGarde > date_fin) {
            dateFinGarde.setTime(date_fin.getTime());
        }
        
        const garde = new this({
            pharmacie_id: pharmacies[pharmacieIndex]._id,
            type_garde: dateActuelle.getDay() === 0 || dateActuelle.getDay() === 6 ? 'weekend' : 'normale',
            date_debut: new Date(dateActuelle),
            date_fin: new Date(dateFinGarde),
            heure_debut: '20:00',
            heure_fin: '08:00',
            zone_couverture: zone,
            telephone_garde: pharmacies[pharmacieIndex].telephone,
            assignation_automatique: true
        });
        
        planning.push(garde);
        
        // Passer à la pharmacie suivante (rotation)
        pharmacieIndex = (pharmacieIndex + 1) % pharmacies.length;
        dateActuelle = new Date(dateFinGarde);
    }
    
    return planning;
};

// Index pour les performances
PharmacieGardeSchema.index({ pharmacie_id: 1, date_debut: 1, date_fin: 1 });
PharmacieGardeSchema.index({ zone_couverture: 1, statut: 1 });
PharmacieGardeSchema.index({ date_debut: 1, date_fin: 1 });
PharmacieGardeSchema.index({ statut: 1, type_garde: 1 });

export default mongoose.model('PharmacieGarde', PharmacieGardeSchema);