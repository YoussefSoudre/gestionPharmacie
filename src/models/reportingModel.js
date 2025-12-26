import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les dashboards personnalisés
const DashboardSchema = new Schema({
    // Identification du dashboard
    nom_dashboard: {
        type: String,
        required: 'Le nom du dashboard est requis',
        trim: true
    },
    
    description: {
        type: String,
        maxlength: 500
    },
    
    code_dashboard: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    
    // Configuration du dashboard
    configuration: {
        // Type et catégorie
        type_dashboard: {
            type: String,
            enum: [
                'executif', 'operationnel', 'analytique', 'financier',
                'inventaire', 'clients', 'performance', 'predictif',
                'conformite', 'qualite'
            ],
            required: true
        },
        
        categorie: {
            type: String,
            enum: ['temps_reel', 'quotidien', 'hebdomadaire', 'mensuel', 'trimestriel', 'annuel'],
            default: 'quotidien'
        },
        
        // Mise à jour automatique
        frequence_maj: {
            type: String,
            enum: ['temps_reel', 'minute', 'heure', 'jour', 'sur_demande'],
            default: 'heure'
        },
        
        derniere_maj: Date,
        prochaine_maj: Date,
        
        // Paramètres d'affichage
        affichage: {
            layout: {
                type: String,
                enum: ['grid', 'masonry', 'flex', 'custom'],
                default: 'grid'
            },
            theme: {
                type: String,
                enum: ['clair', 'sombre', 'contraste_eleve', 'pharmacie_corporate'],
                default: 'clair'
            },
            responsive: {
                type: Boolean,
                default: true
            }
        }
    },
    
    // Widgets et composants
    widgets: [{
        id_widget: {
            type: String,
            required: true
        },
        
        // Configuration du widget
        configuration_widget: {
            type_widget: {
                type: String,
                enum: [
                    'kpi_simple', 'graphique_ligne', 'graphique_barre', 'camembert',
                    'gauge', 'tableau', 'heatmap', 'treemap', 'sankey',
                    'indicateur_tendance', 'alerte', 'liste_top', 'carte_geo'
                ],
                required: true
            },
            
            titre: String,
            sous_titre: String,
            
            // Position et taille
            position: {
                x: Number,
                y: Number,
                largeur: Number,
                hauteur: Number
            },
            
            // Source de données
            source_donnees: {
                collection: String,
                requete: Schema.Types.Mixed,
                aggregation_pipeline: [Schema.Types.Mixed],
                champs_requis: [String],
                filtres: Schema.Types.Mixed
            },
            
            // Configuration visuelle
            style: {
                couleurs: [String],
                police: String,
                taille_police: Number,
                bordures: Boolean,
                ombres: Boolean,
                animation: Boolean
            },
            
            // Paramètres spécifiques au type
            parametres_specifiques: Schema.Types.Mixed
        },
        
        // Données calculées et mises en cache
        donnees_cache: {
            donnees: Schema.Types.Mixed,
            timestamp_cache: Date,
            duree_validite: {
                type: Number,
                default: 3600 // 1 heure en secondes
            }
        },
        
        // Métriques de performance
        performance: {
            temps_chargement_moyen: Number,
            nombre_consultations: {
                type: Number,
                default: 0
            },
            derniere_consultation: Date,
            erreurs_recentes: [{
                date_erreur: Date,
                message_erreur: String,
                type_erreur: String
            }]
        },
        
        // État du widget
        statut: {
            type: String,
            enum: ['actif', 'inactif', 'erreur', 'maintenance'],
            default: 'actif'
        }
    }],
    
    // Filtres globaux du dashboard
    filtres_globaux: [{
        nom_filtre: String,
        type_filtre: {
            type: String,
            enum: ['date', 'utilisateur', 'pharmacie', 'categorie', 'statut', 'custom']
        },
        valeurs_possibles: [Schema.Types.Mixed],
        valeur_defaut: Schema.Types.Mixed,
        obligatoire: {
            type: Boolean,
            default: false
        }
    }],
    
    // Alertes et notifications configurées
    alertes_configurees: [{
        nom_alerte: String,
        
        // Conditions de déclenchement
        conditions: {
            widget_source: String,
            metrique: String,
            operateur: {
                type: String,
                enum: ['>', '<', '>=', '<=', '==', '!=', 'contient', 'ne_contient_pas']
            },
            valeur_seuil: Schema.Types.Mixed,
            periode_evaluation: String
        },
        
        // Actions à effectuer
        actions: {
            notification_push: Boolean,
            email: {
                actif: Boolean,
                destinataires: [String],
                template: String
            },
            sms: {
                actif: Boolean,
                numeros: [String]
            },
            webhook: {
                actif: Boolean,
                url: String,
                methode: String,
                headers: Schema.Types.Mixed
            }
        },
        
        // Historique des déclenchements
        historique_declenchements: [{
            date_declenchement: Date,
            valeur_declenchante: Schema.Types.Mixed,
            actions_executees: [String],
            statut_envoi: String
        }],
        
        statut: {
            type: String,
            enum: ['active', 'inactive', 'suspendue'],
            default: 'active'
        }
    }],
    
    // Permissions et accès
    permissions: {
        // Utilisateurs autorisés
        utilisateurs_autorises: [{
            utilisateur_id: {
                type: Schema.Types.ObjectId,
                ref: 'Utilisateur'
            },
            niveau_acces: {
                type: String,
                enum: ['lecture', 'modification', 'administration'],
                default: 'lecture'
            },
            date_autorisation: {
                type: Date,
                default: Date.now
            }
        }],
        
        // Rôles autorisés
        roles_autorises: [{
            nom_role: String,
            niveau_acces: String
        }],
        
        // Accès public
        acces_public: {
            type: Boolean,
            default: false
        },
        
        // Restrictions temporelles
        restrictions_horaires: {
            heures_acces: {
                debut: String,
                fin: String
            },
            jours_semaine: [String],
            fuseau_horaire: String
        }
    },
    
    // Pharmacie de rattachement
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
    },
    
    // Métadonnées
    created_by: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur'
    },
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    },
    version: {
        type: Number,
        default: 1
    }
});

// Schéma pour les rapports automatisés
const RapportAutomatiseSchema = new Schema({
    // Identification du rapport
    nom_rapport: {
        type: String,
        required: 'Le nom du rapport est requis',
        trim: true
    },
    
    description: String,
    
    code_rapport: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    
    // Configuration du rapport
    configuration: {
        // Type et format
        type_rapport: {
            type: String,
            enum: [
                'financier', 'inventaire', 'ventes', 'clients', 'performance',
                'conformite', 'qualite', 'predictif', 'benchmark'
            ],
            required: true
        },
        
        format_sortie: {
            type: String,
            enum: ['pdf', 'excel', 'word', 'powerpoint', 'html', 'json', 'csv'],
            default: 'pdf'
        },
        
        // Planification
        planification: {
            frequence: {
                type: String,
                enum: ['quotidien', 'hebdomadaire', 'mensuel', 'trimestriel', 'annuel', 'sur_demande'],
                required: true
            },
            
            jour_execution: String, // Pour hebdomadaire: 'lundi', 'mardi', etc.
            date_execution: Number, // Pour mensuel: 1-31
            heure_execution: String, // Format HH:MM
            
            prochaine_execution: Date,
            derniere_execution: Date,
            
            // Gestion des échéances
            decalage_weekend: {
                type: Boolean,
                default: true
            },
            jours_feries_exclus: {
                type: Boolean,
                default: true
            }
        },
        
        // Paramètres temporels
        periode_analyse: {
            type_periode: {
                type: String,
                enum: ['fixe', 'glissante', 'relative'],
                default: 'glissante'
            },
            duree: {
                valeur: Number,
                unite: {
                    type: String,
                    enum: ['jour', 'semaine', 'mois', 'trimestre', 'annee']
                }
            },
            date_debut_fixe: Date,
            date_fin_fixe: Date
        }
    },
    
    // Structure et contenu du rapport
    structure_rapport: {
        // Sections du rapport
        sections: [{
            nom_section: String,
            ordre: Number,
            
            // Type de contenu
            type_contenu: {
                type: String,
                enum: ['texte', 'tableau', 'graphique', 'kpi', 'analyse', 'recommandations']
            },
            
            // Source de données
            source_donnees: {
                collections: [String],
                requetes: [Schema.Types.Mixed],
                aggregations: [Schema.Types.Mixed],
                jointures: [Schema.Types.Mixed]
            },
            
            // Template et formatage
            template: {
                nom_template: String,
                parametres_style: Schema.Types.Mixed,
                mise_en_forme: {
                    titre_section: String,
                    police: String,
                    couleurs: [String],
                    graphiques_config: Schema.Types.Mixed
                }
            },
            
            // Calculs et métriques
            calculs: [{
                nom_calcul: String,
                formule: String,
                type_resultat: String,
                formatage: String
            }],
            
            // Conditions d'inclusion
            conditions_inclusion: {
                seuils: Schema.Types.Mixed,
                filtres: Schema.Types.Mixed,
                logique: String // 'AND', 'OR'
            }
        }],
        
        // En-tête et pied de page
        entete: {
            logo: String,
            titre_personnalise: String,
            informations_pharmacie: Boolean,
            date_generation: Boolean
        },
        
        pied_page: {
            numerotation: Boolean,
            signature_electronique: Boolean,
            mentions_legales: String,
            contact_info: Boolean
        }
    },
    
    // Analyses prédictives intégrées
    analyses_predictives: {
        // Modèles d'IA utilisés
        modeles_actifs: [{
            nom_modele: String,
            type_prediction: {
                type: String,
                enum: ['ventes', 'stock', 'demande', 'tendances', 'anomalies', 'risques']
            },
            
            // Configuration du modèle
            parametres: {
                algorithme: String,
                periode_entrainement: Number,
                variables_predictives: [String],
                horizon_prediction: Number,
                seuil_confiance: Number
            },
            
            // Performance du modèle
            metriques_performance: {
                precision: Number,
                rappel: Number,
                f1_score: Number,
                mae: Number, // Mean Absolute Error
                rmse: Number, // Root Mean Square Error
                derniere_evaluation: Date
            },
            
            // Prédictions récentes
            predictions_recentes: [{
                date_prediction: Date,
                horizon: Number,
                valeur_predite: Number,
                intervalle_confiance: {
                    min: Number,
                    max: Number
                },
                facteurs_influents: [String]
            }],
            
            statut: {
                type: String,
                enum: ['actif', 'inactif', 'entrainement', 'erreur'],
                default: 'actif'
            }
        }],
        
        // Alertes prédictives
        alertes_predictives: [{
            nom_alerte: String,
            type_alerte: String,
            seuil_declenchement: Number,
            niveau_criticite: {
                type: String,
                enum: ['faible', 'moyen', 'eleve', 'critique']
            },
            actions_recommandees: [String]
        }]
    },
    
    // Distribution et diffusion
    distribution: {
        // Destinataires automatiques
        destinataires: [{
            type_destinataire: {
                type: String,
                enum: ['utilisateur', 'role', 'email_externe', 'webhook']
            },
            
            // Informations du destinataire
            destinataire_id: Schema.Types.ObjectId,
            email: String,
            nom: String,
            
            // Préférences de réception
            format_prefere: String,
            notification_immediate: Boolean,
            resume_executif_seulement: Boolean,
            
            // Personnalisation
            sections_incluses: [String],
            niveau_detail: {
                type: String,
                enum: ['executif', 'detaille', 'complet'],
                default: 'detaille'
            }
        }],
        
        // Stockage et archivage
        stockage: {
            dossier_destination: String,
            retention_jours: {
                type: Number,
                default: 365
            },
            archivage_automatique: Boolean,
            compression: Boolean
        },
        
        // Intégrations externes
        integrations: [{
            type_integration: {
                type: String,
                enum: ['sharepoint', 'google_drive', 'dropbox', 'ftp', 'api_externe']
            },
            configuration: Schema.Types.Mixed,
            actif: Boolean
        }]
    },
    
    // Historique des générations
    historique_generations: [{
        date_generation: {
            type: Date,
            default: Date.now
        },
        
        // Résultats de la génération
        resultats: {
            statut: {
                type: String,
                enum: ['succes', 'echec', 'partiel'],
                default: 'succes'
            },
            
            duree_generation: Number, // en secondes
            taille_fichier: Number, // en octets
            nombre_pages: Number,
            
            // Données analysées
            periode_analysee: {
                debut: Date,
                fin: Date
            },
            
            nombre_enregistrements: Number,
            
            // Métriques clés générées
            metriques_cles: Schema.Types.Mixed,
            
            // Alertes détectées
            alertes_detectees: [{
                type_alerte: String,
                severite: String,
                message: String,
                valeur: Schema.Types.Mixed
            }]
        },
        
        // Distribution effectuée
        distribution_effectuee: [{
            destinataire: String,
            methode_envoi: String,
            statut_envoi: String,
            date_envoi: Date,
            erreurs: [String]
        }],
        
        // Fichiers générés
        fichiers_generes: [{
            nom_fichier: String,
            chemin_fichier: String,
            format: String,
            taille: Number,
            checksum: String
        }],
        
        // Logs et erreurs
        logs: [String],
        erreurs: [String]
    }],
    
    // Pharmacie de rattachement
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
    },
    
    // Métadonnées
    created_by: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur'
    },
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    },
    statut: {
        type: String,
        enum: ['actif', 'inactif', 'suspendu', 'archive'],
        default: 'actif'
    }
});

// Schéma pour les KPIs et métriques
const KPIMetriqueSchema = new Schema({
    // Identification du KPI
    nom_kpi: {
        type: String,
        required: 'Le nom du KPI est requis',
        trim: true
    },
    
    code_kpi: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    
    description: String,
    
    // Configuration du KPI
    configuration: {
        // Catégorie et type
        categorie: {
            type: String,
            enum: [
                'financier', 'operationnel', 'client', 'qualite',
                'performance', 'conformite', 'innovation', 'satisfaction'
            ],
            required: true
        },
        
        type_kpi: {
            type: String,
            enum: ['valeur', 'pourcentage', 'ratio', 'indice', 'score', 'tendance'],
            required: true
        },
        
        // Fréquence de calcul
        frequence_calcul: {
            type: String,
            enum: ['temps_reel', 'horaire', 'quotidien', 'hebdomadaire', 'mensuel'],
            default: 'quotidien'
        }
    },
    
    // Formule de calcul
    formule_calcul: {
        // Type de calcul
        type_calcul: {
            type: String,
            enum: ['somme', 'moyenne', 'mediane', 'pourcentage', 'ratio', 'custom'],
            required: true
        },
        
        // Sources de données
        sources_donnees: [{
            collection: String,
            champs: [String],
            filtres: Schema.Types.Mixed,
            aggregation: Schema.Types.Mixed
        }],
        
        // Formule personnalisée (pour type 'custom')
        formule_personnalisee: String,
        
        // Variables et paramètres
        variables: [{
            nom_variable: String,
            source: String,
            type_donnee: String,
            valeur_defaut: Schema.Types.Mixed
        }],
        
        // Pondérations
        ponderations: Schema.Types.Mixed
    },
    
    // Seuils et objectifs
    seuils_objectifs: {
        // Objectif principal
        objectif_cible: {
            valeur: Number,
            type_objectif: {
                type: String,
                enum: ['minimum', 'maximum', 'optimal']
            },
            date_echeance: Date
        },
        
        // Seuils d'alerte
        seuils: {
            critique_bas: Number,
            alerte_bas: Number,
            alerte_haut: Number,
            critique_haut: Number
        },
        
        // Zones de performance
        zones_performance: {
            excellente: { min: Number, max: Number },
            bonne: { min: Number, max: Number },
            acceptable: { min: Number, max: Number },
            mauvaise: { min: Number, max: Number }
        }
    },
    
    // Historique des valeurs
    historique_valeurs: [{
        date_calcul: {
            type: Date,
            default: Date.now
        },
        
        valeur: {
            type: Number,
            required: true
        },
        
        // Contexte du calcul
        contexte: {
            periode_analysee: {
                debut: Date,
                fin: Date
            },
            nombre_donnees: Number,
            methode_calcul: String
        },
        
        // Comparaisons
        comparaisons: {
            periode_precedente: {
                valeur: Number,
                evolution: Number, // en pourcentage
                tendance: String
            },
            
            meme_periode_annee_precedente: {
                valeur: Number,
                evolution: Number
            },
            
            moyenne_glissante: Number,
            
            position_vs_objectif: {
                ecart: Number,
                pourcentage_atteint: Number
            }
        },
        
        // Facteurs d'influence
        facteurs_influence: [{
            facteur: String,
            impact: Number,
            description: String
        }],
        
        // Qualité des données
        qualite_donnees: {
            completude: Number, // pourcentage
            fiabilite: Number,
            fraicheur: Number, // âge des données en heures
            coherence: Number
        }
    }],
    
    // Alertes configurées
    alertes: [{
        nom_alerte: String,
        
        // Conditions
        condition: {
            operateur: String,
            valeur_seuil: Number,
            duree_persistance: Number // en minutes
        },
        
        // Actions
        actions: {
            notification: Boolean,
            email: Boolean,
            escalade: Boolean,
            action_corrective_auto: String
        },
        
        // Historique des déclenchements
        declenchements: [{
            date: Date,
            valeur_declenchante: Number,
            actions_executees: [String]
        }],
        
        statut: {
            type: String,
            enum: ['active', 'inactive'],
            default: 'active'
        }
    }],
    
    // Pharmacie de rattachement
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
    },
    
    // Métadonnées
    created_by: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur'
    },
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    },
    statut: {
        type: String,
        enum: ['actif', 'inactif', 'archive'],
        default: 'actif'
    }
});

// Index d'optimisation
DashboardSchema.index({ code_dashboard: 1 });
DashboardSchema.index({ pharmacie_id: 1, 'configuration.type_dashboard': 1 });
DashboardSchema.index({ 'permissions.utilisateurs_autorises.utilisateur_id': 1 });

RapportAutomatiseSchema.index({ code_rapport: 1 });
RapportAutomatiseSchema.index({ 'configuration.planification.prochaine_execution': 1 });
RapportAutomatiseSchema.index({ pharmacie_id: 1, statut: 1 });

KPIMetriqueSchema.index({ code_kpi: 1 });
KPIMetriqueSchema.index({ pharmacie_id: 1, 'configuration.categorie': 1 });
KPIMetriqueSchema.index({ 'historique_valeurs.date_calcul': -1 });

// Méthodes pour Dashboard
DashboardSchema.methods.mettreAJourWidget = function(idWidget, nouvellesDonnees) {
    const widget = this.widgets.id(idWidget);
    if (widget) {
        widget.donnees_cache.donnees = nouvellesDonnees;
        widget.donnees_cache.timestamp_cache = new Date();
        widget.performance.nombre_consultations += 1;
        
        this.configuration.derniere_maj = new Date();
        return this.save();
    }
    throw new Error('Widget non trouvé');
};

DashboardSchema.methods.verifierPermissions = function(utilisateurId, niveauRequis = 'lecture') {
    const utilisateurAutorise = this.permissions.utilisateurs_autorises.find(
        user => user.utilisateur_id.toString() === utilisateurId.toString()
    );
    
    if (!utilisateurAutorise) return false;
    
    const niveaux = { 'lecture': 1, 'modification': 2, 'administration': 3 };
    return niveaux[utilisateurAutorise.niveau_acces] >= niveaux[niveauRequis];
};

// Méthodes pour RapportAutomatise
RapportAutomatiseSchema.methods.planifierProchaineExecution = function() {
    const maintenant = new Date();
    let prochaineExecution = new Date(maintenant);
    
    switch (this.configuration.planification.frequence) {
        case 'quotidien':
            prochaineExecution.setDate(prochaineExecution.getDate() + 1);
            break;
        case 'hebdomadaire':
            prochaineExecution.setDate(prochaineExecution.getDate() + 7);
            break;
        case 'mensuel':
            prochaineExecution.setMonth(prochaineExecution.getMonth() + 1);
            break;
        case 'trimestriel':
            prochaineExecution.setMonth(prochaineExecution.getMonth() + 3);
            break;
        case 'annuel':
            prochaineExecution.setFullYear(prochaineExecution.getFullYear() + 1);
            break;
    }
    
    // Ajuster l'heure si spécifiée
    if (this.configuration.planification.heure_execution) {
        const [heures, minutes] = this.configuration.planification.heure_execution.split(':');
        prochaineExecution.setHours(parseInt(heures), parseInt(minutes), 0, 0);
    }
    
    this.configuration.planification.prochaine_execution = prochaineExecution;
    return this.save();
};

RapportAutomatiseSchema.methods.genererRapport = async function() {
    const debutGeneration = new Date();
    
    try {
        // Marquer comme en cours de génération
        this.configuration.planification.derniere_execution = debutGeneration;
        
        // Collecter les données pour chaque section
        const donneesRapport = await this._collecterDonneesRapport();
        
        // Appliquer les analyses prédictives
        const analysesPredictives = await this._appliquerAnalysesPredictives(donneesRapport);
        
        // Générer le rapport final
        const resultatGeneration = await this._genererRapportFinal(donneesRapport, analysesPredictives);
        
        // Enregistrer l'historique
        this.historique_generations.push({
            date_generation: debutGeneration,
            resultats: {
                statut: 'succes',
                duree_generation: (new Date() - debutGeneration) / 1000,
                ...resultatGeneration
            }
        });
        
        // Planifier la prochaine exécution
        await this.planifierProchaineExecution();
        
        return resultatGeneration;
        
    } catch (error) {
        // Enregistrer l'erreur
        this.historique_generations.push({
            date_generation: debutGeneration,
            resultats: {
                statut: 'echec',
                duree_generation: (new Date() - debutGeneration) / 1000
            },
            erreurs: [error.message]
        });
        
        throw error;
    }
};

RapportAutomatiseSchema.methods._collecterDonneesRapport = async function() {
    // Simulation de collecte de données
    // Dans la réalité, exécuter les requêtes définies dans structure_rapport.sections
    return {
        donnees_collectees: true,
        timestamp: new Date(),
        sections_traitees: this.structure_rapport.sections.length
    };
};

RapportAutomatiseSchema.methods._appliquerAnalysesPredictives = async function(donnees) {
    // Simulation d'analyses prédictives
    return {
        predictions_generees: this.analyses_predictives.modeles_actifs.length,
        alertes_detectees: Math.floor(Math.random() * 3)
    };
};

RapportAutomatiseSchema.methods._genererRapportFinal = async function(donnees, analyses) {
    return {
        taille_fichier: Math.floor(Math.random() * 1000000) + 100000,
        nombre_pages: Math.floor(Math.random() * 50) + 10,
        metriques_cles: {
            chiffre_affaires: Math.floor(Math.random() * 100000) + 50000,
            nombre_ventes: Math.floor(Math.random() * 1000) + 500,
            satisfaction_client: Math.random() * 20 + 80
        }
    };
};

// Méthodes pour KPIMetrique
KPIMetriqueSchema.methods.calculerValeur = async function(dateDebut, dateFin) {
    try {
        // Collecter les données selon la formule configurée
        const donnees = await this._collecterDonnees(dateDebut, dateFin);
        
        // Appliquer la formule de calcul
        const valeur = await this._appliquerFormule(donnees);
        
        // Calculer les comparaisons
        const comparaisons = await this._calculerComparaisons(valeur, dateDebut, dateFin);
        
        // Évaluer la qualité des données
        const qualiteDonnees = this._evaluerQualiteDonnees(donnees);
        
        // Enregistrer dans l'historique
        this.historique_valeurs.push({
            date_calcul: new Date(),
            valeur: valeur,
            contexte: {
                periode_analysee: { debut: dateDebut, fin: dateFin },
                nombre_donnees: donnees.length,
                methode_calcul: this.formule_calcul.type_calcul
            },
            comparaisons: comparaisons,
            qualite_donnees: qualiteDonnees
        });
        
        // Garder seulement les 1000 dernières valeurs
        if (this.historique_valeurs.length > 1000) {
            this.historique_valeurs.splice(0, this.historique_valeurs.length - 1000);
        }
        
        // Vérifier les alertes
        await this._verifierAlertes(valeur);
        
        await this.save();
        return valeur;
        
    } catch (error) {
        console.error(`Erreur calcul KPI ${this.code_kpi}:`, error);
        throw error;
    }
};

KPIMetriqueSchema.methods._collecterDonnees = async function(dateDebut, dateFin) {
    // Simulation de collecte - dans la réalité, exécuter les requêtes configurées
    return Array.from({length: Math.floor(Math.random() * 100) + 50}, (_, i) => ({
        id: i,
        valeur: Math.random() * 1000,
        date: new Date(dateDebut.getTime() + Math.random() * (dateFin.getTime() - dateDebut.getTime()))
    }));
};

KPIMetriqueSchema.methods._appliquerFormule = async function(donnees) {
    switch (this.formule_calcul.type_calcul) {
        case 'somme':
            return donnees.reduce((sum, item) => sum + item.valeur, 0);
        case 'moyenne':
            return donnees.reduce((sum, item) => sum + item.valeur, 0) / donnees.length;
        case 'mediane':
            const sorted = donnees.map(d => d.valeur).sort((a, b) => a - b);
            const mid = Math.floor(sorted.length / 2);
            return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        default:
            return donnees.length > 0 ? donnees[0].valeur : 0;
    }
};

KPIMetriqueSchema.methods._calculerComparaisons = async function(valeurActuelle, dateDebut, dateFin) {
    // Simulation des comparaisons
    const valeurPrecedente = valeurActuelle * (0.9 + Math.random() * 0.2);
    return {
        periode_precedente: {
            valeur: valeurPrecedente,
            evolution: ((valeurActuelle - valeurPrecedente) / valeurPrecedente) * 100,
            tendance: valeurActuelle > valeurPrecedente ? 'hausse' : 'baisse'
        },
        position_vs_objectif: {
            ecart: this.seuils_objectifs.objectif_cible.valeur ? 
                   valeurActuelle - this.seuils_objectifs.objectif_cible.valeur : 0,
            pourcentage_atteint: this.seuils_objectifs.objectif_cible.valeur ? 
                                 (valeurActuelle / this.seuils_objectifs.objectif_cible.valeur) * 100 : 100
        }
    };
};

KPIMetriqueSchema.methods._evaluerQualiteDonnees = function(donnees) {
    return {
        completude: Math.random() * 20 + 80, // 80-100%
        fiabilite: Math.random() * 15 + 85,  // 85-100%
        fraicheur: Math.random() * 24,       // 0-24 heures
        coherence: Math.random() * 10 + 90   // 90-100%
    };
};

KPIMetriqueSchema.methods._verifierAlertes = async function(valeur) {
    for (const alerte of this.alertes) {
        if (alerte.statut === 'active') {
            let declenchementAlerte = false;
            
            switch (alerte.condition.operateur) {
                case '>':
                    declenchementAlerte = valeur > alerte.condition.valeur_seuil;
                    break;
                case '<':
                    declenchementAlerte = valeur < alerte.condition.valeur_seuil;
                    break;
                case '>=':
                    declenchementAlerte = valeur >= alerte.condition.valeur_seuil;
                    break;
                case '<=':
                    declenchementAlerte = valeur <= alerte.condition.valeur_seuil;
                    break;
            }
            
            if (declenchementAlerte) {
                alerte.declenchements.push({
                    date: new Date(),
                    valeur_declenchante: valeur,
                    actions_executees: ['notification_generee']
                });
                
                // Ici, déclencher les actions configurées (email, notification, etc.)
            }
        }
    }
};

// Méthodes statiques
RapportAutomatiseSchema.statics.obtenirRapportsAGenerer = function() {
    const maintenant = new Date();
    return this.find({
        statut: 'actif',
        'configuration.planification.prochaine_execution': { $lte: maintenant }
    }).sort({ 'configuration.planification.prochaine_execution': 1 });
};

KPIMetriqueSchema.statics.obtenirKPIsDashboard = function(pharmacieId, categorie) {
    const filtre = { pharmacie_id: pharmacieId, statut: 'actif' };
    if (categorie) {
        filtre['configuration.categorie'] = categorie;
    }
    
    return this.find(filtre)
        .select('nom_kpi code_kpi configuration historique_valeurs')
        .sort({ 'configuration.categorie': 1, nom_kpi: 1 });
};

export const Dashboard = mongoose.model('Dashboard', DashboardSchema);
export const RapportAutomatise = mongoose.model('RapportAutomatise', RapportAutomatiseSchema);
export const KPIMetrique = mongoose.model('KPIMetrique', KPIMetriqueSchema);

export { DashboardSchema, RapportAutomatiseSchema, KPIMetriqueSchema };