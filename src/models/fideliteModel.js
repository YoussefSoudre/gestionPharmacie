import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour le programme de fidélité
const ProgrammeFideliteSchema = new Schema({
    // Informations client
    client_id: {
        type: Schema.Types.ObjectId,
        ref: 'Client',
        required: 'L\'ID du client est requis'
    },
    
    // Points de fidélité
    points_actuels: {
        type: Number,
        default: 0,
        min: 0
    },
    points_totaux_gagnes: {
        type: Number,
        default: 0,
        min: 0
    },
    points_totaux_depenses: {
        type: Number,
        default: 0,
        min: 0
    },
    
    // Niveau de fidélité
    niveau_fidelite: {
        type: String,
        enum: ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant'],
        default: 'Bronze'
    },
    
    // Historique des transactions de points
    historique_points: [{
        date: {
            type: Date,
            default: Date.now
        },
        type_transaction: {
            type: String,
            enum: ['gain', 'depense', 'bonus', 'expiration', 'ajustement'],
            required: true
        },
        points: {
            type: Number,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        vente_id: {
            type: Schema.Types.ObjectId,
            ref: 'Vente'
        },
        recompense_id: {
            type: Schema.Types.ObjectId,
            ref: 'Recompense'
        }
    }],
    
    // Récompenses obtenues
    recompenses_obtenues: [{
        recompense_id: {
            type: Schema.Types.ObjectId,
            ref: 'Recompense'
        },
        date_obtention: {
            type: Date,
            default: Date.now
        },
        statut: {
            type: String,
            enum: ['disponible', 'utilisee', 'expiree'],
            default: 'disponible'
        },
        date_utilisation: Date,
        date_expiration: Date
    }],
    
    // Statistiques
    statistiques: {
        nombre_achats: {
            type: Number,
            default: 0
        },
        montant_total_achats: {
            type: Number,
            default: 0
        },
        pharmacie_favorite: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        },
        derniere_visite: Date,
        frequence_visite: {
            type: String,
            enum: ['rare', 'occasionnel', 'regulier', 'frequent', 'tres_frequent'],
            default: 'rare'
        }
    },
    
    // Préférences et segmentation
    segmentation: {
        segment_principal: {
            type: String,
            enum: ['nouveau_client', 'client_regulier', 'client_premium', 'client_a_risque', 'client_inactif'],
            default: 'nouveau_client'
        },
        categories_preferees: [String],
        medicaments_habituels: [{
            medicament_id: {
                type: Schema.Types.ObjectId,
                ref: 'Medicament'
            },
            frequence_achat: Number
        }],
        prix_moyen_panier: Number,
        sensibilite_prix: {
            type: String,
            enum: ['faible', 'moyenne', 'elevee']
        }
    },
    
    // Données de contact et marketing
    preferences_communication: {
        email: {
            type: Boolean,
            default: true
        },
        sms: {
            type: Boolean,
            default: false
        },
        push: {
            type: Boolean,
            default: true
        },
        courrier: {
            type: Boolean,
            default: false
        }
    },
    
    // Consentements
    consentements: {
        rgpd: {
            type: Boolean,
            default: false
        },
        marketing: {
            type: Boolean,
            default: false
        },
        partage_donnees: {
            type: Boolean,
            default: false
        },
        date_consentement: Date
    },
    
    // Métadonnées
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    },
    pharmacie_inscription: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie'
    }
});

// Schéma pour les récompenses disponibles
const RecompenseSchema = new Schema({
    nom: {
        type: String,
        required: 'Le nom de la récompense est requis',
        trim: true
    },
    description: {
        type: String,
        required: 'La description est requise'
    },
    type_recompense: {
        type: String,
        enum: ['reduction_pourcentage', 'reduction_fixe', 'produit_gratuit', 'livraison_gratuite', 'consultation_gratuite', 'points_bonus'],
        required: true
    },
    valeur: {
        type: Number,
        required: 'La valeur de la récompense est requise'
    },
    cout_points: {
        type: Number,
        required: 'Le coût en points est requis',
        min: 1
    },
    
    // Conditions d'éligibilité
    conditions: {
        niveau_minimum: {
            type: String,
            enum: ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant'],
            default: 'Bronze'
        },
        montant_minimum_achat: Number,
        categories_eligibles: [String],
        pharmacies_eligibles: [{
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        }]
    },
    
    // Limites et durée
    limite_utilisation: {
        par_client: Number,
        globale: Number,
        utilisations_actuelles: {
            type: Number,
            default: 0
        }
    },
    duree_validite: {
        type: Number, // en jours
        default: 30
    },
    
    // Statut et disponibilité
    statut: {
        type: String,
        enum: ['active', 'inactive', 'epuisee', 'expiree'],
        default: 'active'
    },
    date_debut: {
        type: Date,
        default: Date.now
    },
    date_fin: Date,
    
    // Métadonnées
    created_date: {
        type: Date,
        default: Date.now
    },
    created_by: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur'
    }
});

// Schéma pour le leaderboard des pharmacies
const LeaderboardSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
    },
    
    // Période du classement
    periode: {
        type: String,
        enum: ['semaine', 'mois', 'trimestre', 'annee'],
        required: true
    },
    date_debut: {
        type: Date,
        required: true
    },
    date_fin: {
        type: Date,
        required: true
    },
    
    // Métriques de performance
    metriques: {
        nombre_clients_fidelite: {
            type: Number,
            default: 0
        },
        points_distribues: {
            type: Number,
            default: 0
        },
        recompenses_utilisees: {
            type: Number,
            default: 0
        },
        chiffre_affaires_fidelite: {
            type: Number,
            default: 0
        },
        taux_retention_clients: {
            type: Number,
            default: 0
        },
        score_satisfaction: {
            type: Number,
            default: 0
        }
    },
    
    // Position dans le classement
    position: {
        type: Number,
        required: true
    },
    score_total: {
        type: Number,
        required: true
    },
    
    // Badges et récompenses
    badges_obtenus: [{
        nom: String,
        description: String,
        date_obtention: {
            type: Date,
            default: Date.now
        }
    }],
    
    // Évolution
    evolution: {
        position_precedente: Number,
        evolution_score: Number,
        tendance: {
            type: String,
            enum: ['hausse', 'baisse', 'stable']
        }
    },
    
    created_date: {
        type: Date,
        default: Date.now
    }
});

// Index pour optimiser les performances
ProgrammeFideliteSchema.index({ client_id: 1 });
ProgrammeFideliteSchema.index({ niveau_fidelite: 1 });
ProgrammeFideliteSchema.index({ 'segmentation.segment_principal': 1 });
ProgrammeFideliteSchema.index({ 'statistiques.derniere_visite': -1 });

RecompenseSchema.index({ statut: 1, date_debut: 1, date_fin: 1 });
RecompenseSchema.index({ cout_points: 1 });
RecompenseSchema.index({ type_recompense: 1 });

LeaderboardSchema.index({ periode: 1, date_debut: -1 });
LeaderboardSchema.index({ position: 1 });
LeaderboardSchema.index({ pharmacie_id: 1, periode: 1 });

// Méthodes du programme de fidélité
ProgrammeFideliteSchema.methods.ajouterPoints = function(points, description, vente_id) {
    this.points_actuels += points;
    this.points_totaux_gagnes += points;
    this.historique_points.push({
        type_transaction: 'gain',
        points: points,
        description: description,
        vente_id: vente_id
    });
    this._mettreAJourNiveau();
    return this.save();
};

ProgrammeFideliteSchema.methods.utiliserPoints = function(points, description, recompense_id) {
    if (this.points_actuels < points) {
        throw new Error('Points insuffisants');
    }
    this.points_actuels -= points;
    this.points_totaux_depenses += points;
    this.historique_points.push({
        type_transaction: 'depense',
        points: -points,
        description: description,
        recompense_id: recompense_id
    });
    return this.save();
};

ProgrammeFideliteSchema.methods._mettreAJourNiveau = function() {
    const points = this.points_totaux_gagnes;
    if (points >= 10000) this.niveau_fidelite = 'Diamant';
    else if (points >= 5000) this.niveau_fidelite = 'Platine';
    else if (points >= 2000) this.niveau_fidelite = 'Or';
    else if (points >= 500) this.niveau_fidelite = 'Argent';
    else this.niveau_fidelite = 'Bronze';
};

// Méthodes pour les récompenses
RecompenseSchema.methods.estEligible = function(client) {
    // Vérifier le niveau minimum
    const niveaux = ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant'];
    const niveauClientIndex = niveaux.indexOf(client.niveau_fidelite);
    const niveauRequis = niveaux.indexOf(this.conditions.niveau_minimum);
    
    if (niveauClientIndex < niveauRequis) return false;
    
    // Vérifier les points disponibles
    if (client.points_actuels < this.cout_points) return false;
    
    // Vérifier la limite d'utilisation
    if (this.limite_utilisation.globale && 
        this.limite_utilisation.utilisations_actuelles >= this.limite_utilisation.globale) {
        return false;
    }
    
    // Vérifier les dates
    const maintenant = new Date();
    if (this.date_debut > maintenant || (this.date_fin && this.date_fin < maintenant)) {
        return false;
    }
    
    return this.statut === 'active';
};

export const ProgrammeFidelite = mongoose.model('ProgrammeFidelite', ProgrammeFideliteSchema);
export const Recompense = mongoose.model('Recompense', RecompenseSchema);
export const Leaderboard = mongoose.model('Leaderboard', LeaderboardSchema);

export { ProgrammeFideliteSchema, RecompenseSchema, LeaderboardSchema };