import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les profils clients détaillés avec historique médical
const ClientDetailleSchema = new Schema({
    // Informations de base (liées au modèle utilisateur)
    utilisateur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'ID utilisateur est requis'
    },
    
    // Informations personnelles étendues
    informations_personnelles: {
        nom: {
            type: String,
            required: true,
            trim: true
        },
        prenom: {
            type: String,
            required: true,
            trim: true
        },
        nom_jeune_fille: String,
        date_naissance: Date,
        sexe: {
            type: String,
            enum: ['M', 'F', 'Autre'],
            required: true
        },
        telephone_principal: String,
        telephone_secondaire: String,
        email_principal: String,
        email_secondaire: String,
        
        // Adresses multiples
        adresses: [{
            type: {
                type: String,
                enum: ['domicile', 'travail', 'facturation', 'livraison'],
                default: 'domicile'
            },
            adresse: String,
            ville: String,
            code_postal: String,
            pays: {
                type: String,
                default: 'France'
            },
            principale: {
                type: Boolean,
                default: false
            }
        }],
        
        // Situation familiale
        situation_familiale: {
            type: String,
            enum: ['celibataire', 'marie', 'divorce', 'veuf', 'concubinage', 'pacs']
        },
        nombre_enfants: {
            type: Number,
            default: 0,
            min: 0
        },
        personne_a_contacter: {
            nom: String,
            telephone: String,
            relation: String
        }
    },
    
    // Historique médical complet
    historique_medical: {
        // Allergies et intolérances
        allergies: [{
            substance: {
                type: String,
                required: true
            },
            type_allergie: {
                type: String,
                enum: ['medicamenteuse', 'alimentaire', 'environnementale', 'autre']
            },
            severite: {
                type: String,
                enum: ['legere', 'moderee', 'severe', 'critique']
            },
            symptomes: [String],
            date_decouverte: Date,
            confirme_par_medecin: {
                type: Boolean,
                default: false
            }
        }],
        
        // Pathologies chroniques
        pathologies_chroniques: [{
            nom: {
                type: String,
                required: true
            },
            code_cim10: String,
            date_diagnostic: Date,
            medecin_traitant: String,
            statut: {
                type: String,
                enum: ['active', 'remission', 'guerrie', 'surveillee']
            },
            notes: String
        }],
        
        // Traitements en cours
        traitements_en_cours: [{
            medicament_id: {
                type: Schema.Types.ObjectId,
                ref: 'Medicament'
            },
            nom_medicament: String,
            dosage: String,
            frequence: String,
            date_debut: Date,
            date_fin_prevue: Date,
            prescripteur: String,
            indication: String,
            observance: {
                type: String,
                enum: ['excellente', 'bonne', 'moyenne', 'faible', 'nulle']
            },
            effets_secondaires: [String]
        }],
        
        // Historique des prescriptions
        historique_prescriptions: [{
            date_prescription: Date,
            prescripteur: {
                nom: String,
                specialite: String,
                rpps: String
            },
            medicaments: [{
                medicament_id: {
                    type: Schema.Types.ObjectId,
                    ref: 'Medicament'
                },
                nom: String,
                dosage: String,
                duree_traitement: String,
                posologie: String
            }],
            diagnostic: String,
            notes: String
        }],
        
        // Contre-indications
        contre_indications: [{
            substance: String,
            type: {
                type: String,
                enum: ['absolue', 'relative']
            },
            raison: String,
            date_identification: Date
        }],
        
        // Antécédents
        antecedents: {
            familiaux: [{
                pathologie: String,
                parente: String,
                age_survenue: Number
            }],
            personnels: [{
                pathologie: String,
                date_survenue: Date,
                contexte: String
            }],
            chirurgicaux: [{
                intervention: String,
                date: Date,
                etablissement: String
            }]
        },
        
        // Paramètres biométriques
        parametres_biometriques: [{
            date_mesure: {
                type: Date,
                default: Date.now
            },
            poids: Number,
            taille: Number,
            imc: Number,
            tension_systolique: Number,
            tension_diastolique: Number,
            frequence_cardiaque: Number,
            temperature: Number,
            glycemie: Number,
            autres_mesures: [{
                parametre: String,
                valeur: Number,
                unite: String
            }]
        }]
    },
    
    // Préférences et habitudes
    preferences: {
        // Préférences médicamenteuses
        forme_preferee: {
            type: String,
            enum: ['comprime', 'gelule', 'sirop', 'pommade', 'injection', 'autre']
        },
        generiques_acceptes: {
            type: Boolean,
            default: true
        },
        pharmacie_preferee: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        },
        pharmacien_referent: String,
        
        // Habitudes de santé
        tabac: {
            statut: {
                type: String,
                enum: ['non_fumeur', 'fumeur', 'ancien_fumeur']
            },
            quantite_quotidienne: Number,
            date_arret: Date
        },
        alcool: {
            consommation: {
                type: String,
                enum: ['aucune', 'occasionnelle', 'moderee', 'reguliere', 'excessive']
            },
            unites_par_semaine: Number
        },
        activite_physique: {
            niveau: {
                type: String,
                enum: ['sedentaire', 'leger', 'modere', 'intense', 'tres_intense']
            },
            frequence_hebdomadaire: Number,
            types_activites: [String]
        },
        
        // Préférences de communication
        canal_prefere: {
            type: String,
            enum: ['telephone', 'email', 'sms', 'courrier', 'application']
        },
        horaires_contact: {
            matin: boolean,
            apres_midi: boolean,
            soir: boolean
        },
        langue_preferee: {
            type: String,
            default: 'fr'
        }
    },
    
    // Segmentation automatique avancée
    segmentation_automatique: {
        // Segment principal calculé automatiquement
        segment_principal: {
            type: String,
            enum: [
                'nouveau_client',
                'client_occasionnel', 
                'client_regulier',
                'client_fidele',
                'client_premium',
                'client_a_risque',
                'client_chronique',
                'client_age',
                'client_famille',
                'client_professionnel'
            ]
        },
        
        // Sous-segments détaillés
        sous_segments: [{
            nom: String,
            score: Number,
            criteres: [String]
        }],
        
        // Score de valeur client (CLV)
        score_valeur_client: {
            type: Number,
            default: 0
        },
        
        // Profil de risque
        profil_risque: {
            niveau: {
                type: String,
                enum: ['faible', 'moyen', 'eleve', 'critique']
            },
            facteurs_risque: [String],
            score_risque: Number
        },
        
        // Potentiel commercial
        potentiel_commercial: {
            score: Number,
            categories_cibles: [String],
            produits_recommandes: [{
                medicament_id: {
                    type: Schema.Types.ObjectId,
                    ref: 'Medicament'
                },
                score_pertinence: Number,
                raison_recommandation: String
            }]
        },
        
        // Date de dernière mise à jour automatique
        derniere_mise_a_jour: {
            type: Date,
            default: Date.now
        }
    },
    
    // Historique des interactions
    historique_interactions: [{
        date: {
            type: Date,
            default: Date.now
        },
        type_interaction: {
            type: String,
            enum: ['achat', 'conseil', 'reclamation', 'information', 'rdv', 'autre']
        },
        canal: {
            type: String,
            enum: ['comptoir', 'telephone', 'email', 'application', 'site_web']
        },
        pharmacie_id: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        },
        employe_id: {
            type: Schema.Types.ObjectId,
            ref: 'Utilisateur'
        },
        details: String,
        satisfaction: {
            type: Number,
            min: 1,
            max: 5
        },
        suivi_requis: Boolean
    }],
    
    // Consentements et préférences RGPD
    consentements: {
        collecte_donnees_medicales: {
            accorde: Boolean,
            date: Date,
            version_cgv: String
        },
        utilisation_donnees_marketing: {
            accorde: Boolean,
            date: Date
        },
        partage_donnees_partenaires: {
            accorde: Boolean,
            date: Date
        },
        conservation_historique: {
            accorde: Boolean,
            date: Date,
            duree_souhaitee: Number // en années
        }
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
    derniere_visite: Date,
    pharmacie_creation: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie'
    },
    statut_profil: {
        type: String,
        enum: ['actif', 'inactif', 'suspendu', 'archive'],
        default: 'actif'
    }
});

// Index pour optimiser les performances
ClientDetailleSchema.index({ utilisateur_id: 1 });
ClientDetailleSchema.index({ 'segmentation_automatique.segment_principal': 1 });
ClientDetailleSchema.index({ 'segmentation_automatique.score_valeur_client': -1 });
ClientDetailleSchema.index({ 'historique_medical.allergies.substance': 1 });
ClientDetailleSchema.index({ 'historique_medical.pathologies_chroniques.nom': 1 });
ClientDetailleSchema.index({ 'preferences.pharmacie_preferee': 1 });
ClientDetailleSchema.index({ derniere_visite: -1 });
ClientDetailleSchema.index({ statut_profil: 1 });

// Méthodes pour la segmentation automatique
ClientDetailleSchema.methods.calculerSegmentPrincipal = function() {
    const maintenant = new Date();
    const unMoisEnMs = 30 * 24 * 60 * 60 * 1000;
    const sixMoisEnMs = 6 * unMoisEnMs;
    
    // Calculer l'ancienneté
    const anciennete = maintenant - this.created_date;
    
    // Calculer la fréquence des interactions
    const interactionsRecentes = this.historique_interactions.filter(
        inter => (maintenant - inter.date) <= sixMoisEnMs
    ).length;
    
    // Calculer le score de valeur
    const scoreValeur = this.segmentation_automatique.score_valeur_client || 0;
    
    // Logique de segmentation
    if (anciennete < unMoisEnMs) {
        this.segmentation_automatique.segment_principal = 'nouveau_client';
    } else if (this.historique_medical.pathologies_chroniques.length > 0) {
        this.segmentation_automatique.segment_principal = 'client_chronique';
    } else if (scoreValeur > 1000) {
        this.segmentation_automatique.segment_principal = 'client_premium';
    } else if (interactionsRecentes >= 10) {
        this.segmentation_automatique.segment_principal = 'client_fidele';
    } else if (interactionsRecentes >= 5) {
        this.segmentation_automatique.segment_principal = 'client_regulier';
    } else if (interactionsRecentes >= 1) {
        this.segmentation_automatique.segment_principal = 'client_occasionnel';
    } else {
        this.segmentation_automatique.segment_principal = 'client_a_risque';
    }
    
    this.segmentation_automatique.derniere_mise_a_jour = maintenant;
    return this.save();
};

// Méthode pour calculer le profil de risque
ClientDetailleSchema.methods.calculerProfilRisque = function() {
    let scoreRisque = 0;
    const facteursRisque = [];
    
    // Vérifier les allergies sévères
    const allergiesSeveres = this.historique_medical.allergies.filter(
        allergie => allergie.severite === 'severe' || allergie.severite === 'critique'
    );
    if (allergiesSeveres.length > 0) {
        scoreRisque += 30;
        facteursRisque.push('Allergies sévères');
    }
    
    // Vérifier les pathologies chroniques
    if (this.historique_medical.pathologies_chroniques.length > 2) {
        scoreRisque += 25;
        facteursRisque.push('Pathologies multiples');
    }
    
    // Vérifier le nombre de traitements
    if (this.historique_medical.traitements_en_cours.length > 5) {
        scoreRisque += 20;
        facteursRisque.push('Polymédication');
    }
    
    // Vérifier l'âge (si disponible)
    if (this.informations_personnelles.date_naissance) {
        const age = new Date().getFullYear() - this.informations_personnelles.date_naissance.getFullYear();
        if (age > 75) {
            scoreRisque += 15;
            facteursRisque.push('Âge avancé');
        }
    }
    
    // Déterminer le niveau de risque
    let niveau;
    if (scoreRisque >= 70) niveau = 'critique';
    else if (scoreRisque >= 40) niveau = 'eleve';
    else if (scoreRisque >= 20) niveau = 'moyen';
    else niveau = 'faible';
    
    this.segmentation_automatique.profil_risque = {
        niveau: niveau,
        facteurs_risque: facteursRisque,
        score_risque: scoreRisque
    };
    
    return this.save();
};

// Méthode pour ajouter une interaction
ClientDetailleSchema.methods.ajouterInteraction = function(typeInteraction, canal, details, pharmacieId, employeId) {
    this.historique_interactions.push({
        type_interaction: typeInteraction,
        canal: canal,
        details: details,
        pharmacie_id: pharmacieId,
        employe_id: employeId
    });
    
    this.derniere_visite = new Date();
    this.updated_date = new Date();
    
    // Recalculer la segmentation
    this.calculerSegmentPrincipal();
    
    return this.save();
};

// Middleware pour mise à jour automatique de la date
ClientDetailleSchema.pre('save', function(next) {
    this.updated_date = new Date();
    next();
});

export default mongoose.model('ClientDetaille', ClientDetailleSchema);
export { ClientDetailleSchema };