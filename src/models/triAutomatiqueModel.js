import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les zones de stockage automatisées
const ZoneStockageSchema = new Schema({
    // Identification de la zone
    nom_zone: {
        type: String,
        required: 'Le nom de la zone est requis',
        trim: true
    },
    
    code_zone: {
        type: String,
        required: 'Le code de la zone est requis',
        unique: true,
        uppercase: true
    },
    
    // Emplacement physique
    emplacement: {
        batiment: String,
        etage: Number,
        section: String,
        coordonnees: {
            x: Number,
            y: Number,
            z: Number
        }
    },
    
    // Caractéristiques de la zone
    caracteristiques: {
        type_stockage: {
            type: String,
            enum: [
                'temperature_ambiante', 'refrigere', 'congele', 
                'temperature_controlee', 'zone_seche', 'zone_humide',
                'stockage_narcotics', 'stockage_haute_securite'
            ],
            required: true
        },
        
        temperature: {
            min: {
                type: Number,
                default: 15
            },
            max: {
                type: Number,
                default: 25
            },
            actuelle: Number
        },
        
        humidite: {
            min: {
                type: Number,
                default: 30
            },
            max: {
                type: Number,
                default: 70
            },
            actuelle: Number
        },
        
        pression: {
            valeur: Number,
            unite: {
                type: String,
                default: 'hPa'
            }
        },
        
        eclairage: {
            intensite_max: Number,
            uv_filtre: {
                type: Boolean,
                default: true
            }
        }
    },
    
    // Capacité et dimensions
    capacite: {
        volume_total: {
            type: Number,
            required: true // en litres
        },
        volume_utilise: {
            type: Number,
            default: 0
        },
        nombre_emplacements: {
            type: Number,
            required: true
        },
        emplacements_occupes: {
            type: Number,
            default: 0
        },
        dimensions: {
            longueur: Number, // en cm
            largeur: Number,
            hauteur: Number
        }
    },
    
    // Système robotique
    systeme_robotique: {
        type_robot: {
            type: String,
            enum: ['bras_articule', 'convoyeur_intelligent', 'drone_stockage', 'agv', 'pick_and_place']
        },
        
        modele_robot: String,
        numero_serie: String,
        
        // Spécifications techniques
        specifications: {
            charge_max: Number, // en kg
            vitesse_max: Number, // en m/s
            precision: Number, // en mm
            portee: Number, // en cm
            nombre_axes: Number,
            capteurs: [String]
        },
        
        // État du robot
        etat_operationnel: {
            type: String,
            enum: ['operationnel', 'maintenance', 'erreur', 'hors_service', 'calibration'],
            default: 'operationnel'
        },
        
        derniere_maintenance: Date,
        prochaine_maintenance: Date,
        
        // Statistiques de performance
        statistiques: {
            operations_reussies: {
                type: Number,
                default: 0
            },
            operations_echouees: {
                type: Number,
                default: 0
            },
            temps_fonctionnement: {
                type: Number,
                default: 0 // en heures
            },
            taux_disponibilite: {
                type: Number,
                default: 100 // en pourcentage
            }
        }
    },
    
    // Règles de tri automatique
    regles_tri: [{
        nom_regle: {
            type: String,
            required: true
        },
        
        // Critères de tri
        criteres: {
            // Par médicament
            categories_medicaments: [String],
            forme_pharmaceutique: [String],
            fabricants: [String],
            
            // Par date
            date_expiration: {
                priorite_fifo: {
                    type: Boolean,
                    default: true
                },
                seuil_alerte_jours: {
                    type: Number,
                    default: 90
                }
            },
            
            // Par fréquence d'utilisation
            frequence_sortie: {
                type: String,
                enum: ['tres_haute', 'haute', 'moyenne', 'faible', 'tres_faible']
            },
            
            // Par valeur
            valeur_unitaire: {
                min: Number,
                max: Number
            },
            
            // Par taille/poids
            dimensions: {
                taille_max: String,
                poids_max: Number
            },
            
            // Par température de stockage
            temperature_stockage: String
        },
        
        // Actions automatiques
        actions: {
            emplacement_cible: String,
            priorite_tri: {
                type: Number,
                min: 1,
                max: 10,
                default: 5
            },
            
            // Notifications
            notifications: {
                stock_faible: Boolean,
                expiration_proche: Boolean,
                anomalie_detectee: Boolean
            },
            
            // Réorganisation automatique
            reorganisation_auto: {
                active: {
                    type: Boolean,
                    default: true
                },
                frequence: {
                    type: String,
                    enum: ['quotidienne', 'hebdomadaire', 'mensuelle', 'sur_demande'],
                    default: 'quotidienne'
                }
            }
        },
        
        // Conditions d'activation
        conditions_activation: {
            jours_semaine: [String],
            heures_activation: {
                debut: String,
                fin: String
            },
            seuil_declenchement: {
                pourcentage_remplissage: Number,
                nombre_elements: Number
            }
        },
        
        statut: {
            type: String,
            enum: ['active', 'inactive', 'suspendue'],
            default: 'active'
        },
        
        date_creation: {
            type: Date,
            default: Date.now
        },
        derniere_execution: Date
    }],
    
    // Capteurs IoT intégrés
    capteurs: [{
        type_capteur: {
            type: String,
            enum: [
                'temperature', 'humidite', 'pression', 'mouvement',
                'poids', 'presence', 'vibration', 'luminosite',
                'gaz', 'fumee', 'niveau_liquide'
            ],
            required: true
        },
        
        identifiant_capteur: {
            type: String,
            required: true
        },
        
        emplacement_capteur: String,
        
        // Valeurs et seuils
        valeur_actuelle: Number,
        valeur_min: Number,
        valeur_max: Number,
        seuil_alerte_bas: Number,
        seuil_alerte_haut: Number,
        unite_mesure: String,
        
        // État du capteur
        etat: {
            type: String,
            enum: ['actif', 'inactif', 'erreur', 'maintenance'],
            default: 'actif'
        },
        
        derniere_lecture: Date,
        frequence_lecture: {
            type: Number,
            default: 300 // en secondes
        },
        
        // Historique des valeurs (limité)
        historique_valeurs: [{
            valeur: Number,
            timestamp: {
                type: Date,
                default: Date.now
            }
        }],
        
        // Calibration
        derniere_calibration: Date,
        prochaine_calibration: Date,
        facteur_correction: {
            type: Number,
            default: 1.0
        }
    }],
    
    // Historique des opérations
    historique_operations: [{
        date_operation: {
            type: Date,
            default: Date.now
        },
        
        type_operation: {
            type: String,
            enum: [
                'stockage', 'prelevement', 'reorganisation', 'maintenance',
                'inventaire', 'transfert', 'controle_qualite'
            ],
            required: true
        },
        
        // Détails de l'opération
        details: {
            medicament_id: {
                type: Schema.Types.ObjectId,
                ref: 'Medicament'
            },
            quantite: Number,
            emplacement_source: String,
            emplacement_destination: String,
            operateur: String, // utilisateur ou robot
            duree_operation: Number, // en secondes
            resultat: {
                type: String,
                enum: ['succes', 'echec', 'partiel'],
                default: 'succes'
            },
            erreurs: [String],
            commentaires: String
        },
        
        // Mesures de performance
        performance: {
            temps_execution: Number,
            precision_placement: Number,
            energie_consommee: Number
        }
    }],
    
    // Maintenance prédictive
    maintenance_predictive: {
        // Modèle d'IA pour prédiction
        modele_prediction: {
            nom_modele: String,
            version: String,
            derniere_mise_a_jour: Date,
            precision_modele: Number
        },
        
        // Prédictions actuelles
        predictions: [{
            composant: String,
            type_maintenance: {
                type: String,
                enum: ['preventive', 'corrective', 'urgente']
            },
            probabilite_panne: Number,
            date_prevue: Date,
            cout_estime: Number,
            impact_operations: {
                type: String,
                enum: ['faible', 'moyen', 'eleve', 'critique']
            }
        }],
        
        // Indicateurs de santé
        indicateurs_sante: {
            score_global: {
                type: Number,
                min: 0,
                max: 100,
                default: 100
            },
            usure_mecanique: Number,
            degradation_capteurs: Number,
            performance_algorithmes: Number,
            consommation_energie: Number
        }
    },
    
    // Configuration et paramètres
    configuration: {
        // Paramètres d'optimisation
        optimisation: {
            algorithme_tri: {
                type: String,
                enum: ['fifo', 'lifo', 'abc_analysis', 'machine_learning', 'hybrid'],
                default: 'abc_analysis'
            },
            
            // Paramètres ML
            parametres_ml: {
                modele_utilise: String,
                seuil_confiance: {
                    type: Number,
                    default: 0.85
                },
                periode_reapprentissage: {
                    type: Number,
                    default: 30 // en jours
                }
            }
        },
        
        // Sécurité
        securite: {
            niveau_acces_requis: {
                type: String,
                enum: ['public', 'employe', 'pharmacien', 'admin', 'systeme'],
                default: 'employe'
            },
            
            controle_biometrique: {
                type: Boolean,
                default: false
            },
            
            log_acces: {
                type: Boolean,
                default: true
            },
            
            chiffrement_donnees: {
                type: Boolean,
                default: true
            }
        },
        
        // Intégrations
        integrations: {
            erp_principal: String,
            systeme_inventaire: String,
            apis_externes: [String],
            protocoles_communication: [String]
        }
    },
    
    // État général de la zone
    statut_zone: {
        type: String,
        enum: ['active', 'inactive', 'maintenance', 'erreur', 'installation'],
        default: 'active'
    },
    
    // Pharmacie de rattachement
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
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
    version_firmware: String,
    version_logiciel: String
});

// Schéma pour les tâches de tri automatique
const TacheTriAutomatiqueSchema = new Schema({
    // Identification de la tâche
    numero_tache: {
        type: String,
        required: true,
        unique: true
    },
    
    // Type et priorité
    type_tache: {
        type: String,
        enum: [
            'tri_nouveau_stock', 'reorganisation_zone', 'inventaire_automatique',
            'transfert_inter_zones', 'controle_expiration', 'optimisation_espace',
            'maintenance_preventive', 'urgence_medicale'
        ],
        required: true
    },
    
    priorite: {
        type: Number,
        min: 1,
        max: 10,
        default: 5
    },
    
    // Zone concernée
    zone_stockage_id: {
        type: Schema.Types.ObjectId,
        ref: 'ZoneStockage',
        required: true
    },
    
    // Détails de la tâche
    details_tache: {
        // Médicaments concernés
        medicaments: [{
            medicament_id: {
                type: Schema.Types.ObjectId,
                ref: 'Medicament'
            },
            quantite_a_traiter: Number,
            emplacement_actuel: String,
            emplacement_cible: String,
            actions_requises: [String]
        }],
        
        // Instructions spécifiques
        instructions: {
            algorithme_tri: String,
            criteres_specifiques: Schema.Types.Mixed,
            contraintes_temps: {
                duree_max: Number, // en minutes
                heure_limite: Date
            },
            
            // Conditions d'exécution
            conditions: {
                temperature_requise: {
                    min: Number,
                    max: Number
                },
                personnel_requis: Boolean,
                equipement_special: [String]
            }
        }
    },
    
    // Planification et exécution
    planification: {
        date_creation: {
            type: Date,
            default: Date.now
        },
        date_prevue: Date,
        date_debut_execution: Date,
        date_fin_execution: Date,
        
        // Récurrence
        recurrence: {
            type: String,
            enum: ['unique', 'quotidienne', 'hebdomadaire', 'mensuelle', 'conditionnelle'],
            default: 'unique'
        },
        
        prochaine_execution: Date
    },
    
    // État de la tâche
    statut: {
        type: String,
        enum: [
            'en_attente', 'planifiee', 'en_cours', 'suspendue',
            'terminee', 'echouee', 'annulee'
        ],
        default: 'en_attente'
    },
    
    // Progression
    progression: {
        pourcentage_completion: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
        },
        
        etapes_completees: [String],
        etape_actuelle: String,
        temps_estime_restant: Number, // en minutes
        
        // Résultats intermédiaires
        resultats_partiels: {
            elements_traites: Number,
            elements_en_erreur: Number,
            optimisations_appliquees: [String]
        }
    },
    
    // Ressources utilisées
    ressources: {
        robots_assignes: [String],
        personnel_assigne: [String],
        equipements_utilises: [String],
        
        // Consommation
        energie_consommee: Number, // en kWh
        temps_robot_utilise: Number, // en minutes
        cout_operation: Number
    },
    
    // Résultats et métriques
    resultats: {
        // Résultats finaux
        elements_traites_total: Number,
        elements_en_erreur_total: Number,
        taux_reussite: Number,
        
        // Métriques de performance
        temps_execution_reel: Number,
        efficacite_energetique: Number,
        precision_placement: Number,
        
        // Améliorations apportées
        ameliorations: {
            gain_espace: Number, // en pourcentage
            reduction_temps_acces: Number, // en secondes
            optimisation_stock: Number,
            reduction_gaspillage: Number
        },
        
        // Anomalies détectées
        anomalies: [{
            type_anomalie: String,
            description: String,
            severite: {
                type: String,
                enum: ['faible', 'moyenne', 'haute', 'critique']
            },
            action_corrective: String,
            statut_resolution: String
        }]
    },
    
    // Logs et traçabilité
    logs: [{
        timestamp: {
            type: Date,
            default: Date.now
        },
        niveau: {
            type: String,
            enum: ['info', 'warning', 'error', 'debug'],
            default: 'info'
        },
        message: String,
        composant: String,
        details: Schema.Types.Mixed
    }],
    
    // Historique des modifications
    historique_modifications: [{
        date_modification: {
            type: Date,
            default: Date.now
        },
        utilisateur: String,
        type_modification: String,
        ancienne_valeur: Schema.Types.Mixed,
        nouvelle_valeur: Schema.Types.Mixed,
        raison: String
    }]
});

// Index d'optimisation
ZoneStockageSchema.index({ code_zone: 1 });
ZoneStockageSchema.index({ pharmacie_id: 1, statut_zone: 1 });
ZoneStockageSchema.index({ 'systeme_robotique.etat_operationnel': 1 });

TacheTriAutomatiqueSchema.index({ numero_tache: 1 });
TacheTriAutomatiqueSchema.index({ zone_stockage_id: 1, statut: 1 });
TacheTriAutomatiqueSchema.index({ priorite: -1, 'planification.date_prevue': 1 });

// Méthodes pour ZoneStockage
ZoneStockageSchema.methods.calculerEfficaciteStockage = function() {
    const tauxOccupation = (this.capacite.emplacements_occupes / this.capacite.nombre_emplacements) * 100;
    const utilisationVolume = (this.capacite.volume_utilise / this.capacite.volume_total) * 100;
    
    return {
        taux_occupation: tauxOccupation,
        utilisation_volume: utilisationVolume,
        efficacite_globale: (tauxOccupation + utilisationVolume) / 2
    };
};

ZoneStockageSchema.methods.predireMaintenanceNecessaire = function() {
    const maintenant = new Date();
    const predictions = this.maintenance_predictive.predictions;
    
    return predictions.filter(pred => {
        const joursRestants = (pred.date_prevue - maintenant) / (1000 * 60 * 60 * 24);
        return joursRestants <= 30 && pred.probabilite_panne > 0.7;
    });
};

ZoneStockageSchema.methods.optimiserRegles = function() {
    // Analyse des performances des règles existantes
    const reglesActives = this.regles_tri.filter(regle => regle.statut === 'active');
    
    // Algorithme d'optimisation basé sur l'historique
    reglesActives.forEach(regle => {
        // Simuler l'optimisation des paramètres
        if (regle.derniere_execution) {
            const performance = this._analyserPerformanceRegle(regle);
            if (performance.efficacite < 0.8) {
                this._ajusterParametresRegle(regle, performance);
            }
        }
    });
    
    this.updated_date = new Date();
    return this.save();
};

ZoneStockageSchema.methods._analyserPerformanceRegle = function(regle) {
    // Simulation d'analyse de performance
    return {
        efficacite: Math.random() * 0.4 + 0.6, // Entre 0.6 et 1.0
        temps_execution_moyen: Math.random() * 300 + 60, // Entre 1 et 6 minutes
        taux_erreur: Math.random() * 0.1, // Jusqu'à 10%
        cout_energie: Math.random() * 50 + 10 // Entre 10 et 60 kWh
    };
};

ZoneStockageSchema.methods._ajusterParametresRegle = function(regle, performance) {
    // Ajustements automatiques basés sur l'IA
    if (performance.temps_execution_moyen > 240) {
        regle.actions.priorite_tri = Math.min(regle.actions.priorite_tri + 1, 10);
    }
    
    if (performance.taux_erreur > 0.05) {
        // Réduire la complexité des critères
        if (regle.criteres.categories_medicaments.length > 5) {
            regle.criteres.categories_medicaments = regle.criteres.categories_medicaments.slice(0, 5);
        }
    }
};

// Méthodes pour TacheTriAutomatique
TacheTriAutomatiqueSchema.methods.demarrerExecution = function() {
    this.statut = 'en_cours';
    this.planification.date_debut_execution = new Date();
    this.progression.etape_actuelle = 'initialisation';
    
    this.logs.push({
        niveau: 'info',
        message: 'Début d\'exécution de la tâche de tri automatique',
        composant: 'systeme_tri'
    });
    
    return this.save();
};

TacheTriAutomatiqueSchema.methods.mettreAJourProgression = function(pourcentage, etapeActuelle, resultatsPartiels) {
    this.progression.pourcentage_completion = pourcentage;
    this.progression.etape_actuelle = etapeActuelle;
    
    if (resultatsPartiels) {
        Object.assign(this.progression.resultats_partiels, resultatsPartiels);
    }
    
    // Estimation du temps restant basée sur la progression
    if (pourcentage > 0 && this.planification.date_debut_execution) {
        const tempsEcoule = (new Date() - this.planification.date_debut_execution) / 60000; // en minutes
        const tempsTotal = (tempsEcoule / pourcentage) * 100;
        this.progression.temps_estime_restant = Math.max(0, tempsTotal - tempsEcoule);
    }
    
    return this.save();
};

TacheTriAutomatiqueSchema.methods.terminerAvecSucces = function(resultatsFinaux) {
    this.statut = 'terminee';
    this.planification.date_fin_execution = new Date();
    this.progression.pourcentage_completion = 100;
    
    // Calculer les métriques finales
    const dureeExecution = (this.planification.date_fin_execution - this.planification.date_debut_execution) / 60000;
    this.resultats.temps_execution_reel = dureeExecution;
    
    if (resultatsFinaux) {
        Object.assign(this.resultats, resultatsFinaux);
    }
    
    // Calculer le taux de réussite
    const totalElements = this.resultats.elements_traites_total + this.resultats.elements_en_erreur_total;
    if (totalElements > 0) {
        this.resultats.taux_reussite = (this.resultats.elements_traites_total / totalElements) * 100;
    }
    
    this.logs.push({
        niveau: 'info',
        message: 'Tâche terminée avec succès',
        composant: 'systeme_tri',
        details: { taux_reussite: this.resultats.taux_reussite }
    });
    
    // Planifier la prochaine exécution si récurrente
    if (this.planification.recurrence !== 'unique') {
        this._planifierProchaineExecution();
    }
    
    return this.save();
};

TacheTriAutomatiqueSchema.methods._planifierProchaineExecution = function() {
    const maintenant = new Date();
    let prochaineDate = new Date(maintenant);
    
    switch (this.planification.recurrence) {
        case 'quotidienne':
            prochaineDate.setDate(prochaineDate.getDate() + 1);
            break;
        case 'hebdomadaire':
            prochaineDate.setDate(prochaineDate.getDate() + 7);
            break;
        case 'mensuelle':
            prochaineDate.setMonth(prochaineDate.getMonth() + 1);
            break;
    }
    
    this.planification.prochaine_execution = prochaineDate;
};

// Méthodes statiques
ZoneStockageSchema.statics.obtenirZonesOptimisees = function(pharmacieId) {
    return this.aggregate([
        { $match: { pharmacie_id: mongoose.Types.ObjectId(pharmacieId), statut_zone: 'active' } },
        {
            $addFields: {
                efficacite: {
                    $multiply: [
                        { $divide: ['$capacite.emplacements_occupes', '$capacite.nombre_emplacements'] },
                        100
                    ]
                }
            }
        },
        { $sort: { efficacite: -1 } },
        {
            $project: {
                nom_zone: 1,
                code_zone: 1,
                efficacite: 1,
                'capacite.volume_utilise': 1,
                'capacite.volume_total': 1,
                'systeme_robotique.etat_operationnel': 1
            }
        }
    ]);
};

TacheTriAutomatiqueSchema.statics.obtenirTachesEnAttente = function(zoneId) {
    return this.find({
        zone_stockage_id: zoneId,
        statut: { $in: ['en_attente', 'planifiee'] }
    }).sort({ priorite: -1, 'planification.date_prevue': 1 });
};

export const ZoneStockage = mongoose.model('ZoneStockage', ZoneStockageSchema);
export const TacheTriAutomatique = mongoose.model('TacheTriAutomatique', TacheTriAutomatiqueSchema);

export { ZoneStockageSchema, TacheTriAutomatiqueSchema };