import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour le tracking carbone et impact environnemental
const TrackingCarboneSchema = new Schema({
    // Référence de la pharmacie
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
    },
    
    // Période de mesure
    periode_mesure: {
        debut: {
            type: Date,
            required: true
        },
        fin: {
            type: Date,
            required: true
        },
        type_periode: {
            type: String,
            enum: ['quotidienne', 'hebdomadaire', 'mensuelle', 'trimestrielle', 'annuelle'],
            default: 'mensuelle'
        }
    },
    
    // Émissions carbone par catégorie
    emissions_carbone: {
        // Consommation énergétique
        energie: {
            electricite: {
                consommation_kwh: {
                    type: Number,
                    default: 0
                },
                emissions_co2_kg: {
                    type: Number,
                    default: 0
                },
                source_energie: {
                    type: String,
                    enum: ['reseau_standard', 'renouvelable', 'mixte', 'solaire', 'eolien'],
                    default: 'reseau_standard'
                },
                cout_euros: Number
            },
            
            gaz: {
                consommation_kwh: {
                    type: Number,
                    default: 0
                },
                emissions_co2_kg: {
                    type: Number,
                    default: 0
                },
                cout_euros: Number
            },
            
            chauffage: {
                consommation_kwh: {
                    type: Number,
                    default: 0
                },
                emissions_co2_kg: {
                    type: Number,
                    default: 0
                },
                type_chauffage: {
                    type: String,
                    enum: ['gaz', 'electrique', 'fuel', 'pompe_chaleur', 'biomasse']
                }
            }
        },
        
        // Transport et logistique
        transport: {
            livraisons: {
                nombre_livraisons: {
                    type: Number,
                    default: 0
                },
                distance_totale_km: {
                    type: Number,
                    default: 0
                },
                emissions_co2_kg: {
                    type: Number,
                    default: 0
                },
                
                // Détail par mode de transport
                modes_transport: [{
                    mode: {
                        type: String,
                        enum: ['camion_diesel', 'camion_electrique', 'camionnette', 'moto', 'velo', 'drone']
                    },
                    pourcentage_utilisation: Number,
                    emissions_unitaires: Number
                }]
            },
            
            deplacements_personnel: {
                distance_totale_km: {
                    type: Number,
                    default: 0
                },
                emissions_co2_kg: {
                    type: Number,
                    default: 0
                },
                modes_transport: [{
                    mode: String,
                    pourcentage: Number,
                    distance_km: Number
                }]
            }
        },
        
        // Déchets et recyclage
        dechets: {
            production_totale_kg: {
                type: Number,
                default: 0
            },
            
            // Catégories de déchets
            categories: [{
                type_dechet: {
                    type: String,
                    enum: [
                        'medicaments_perime', 'emballages_carton', 'plastique',
                        'verre', 'metal', 'electronique', 'papier',
                        'dechets_infectieux', 'chimique', 'radioactif'
                    ]
                },
                quantite_kg: Number,
                methode_traitement: {
                    type: String,
                    enum: ['recyclage', 'incineration', 'enfouissement', 'valorisation_energetique', 'traitement_special']
                },
                emissions_traitement_co2_kg: Number,
                cout_traitement: Number
            }],
            
            taux_recyclage: {
                type: Number,
                min: 0,
                max: 100,
                default: 0
            }
        },
        
        // Équipements et infrastructure
        equipements: {
            refrigeration: {
                consommation_kwh: Number,
                emissions_co2_kg: Number,
                type_refrigerant: String,
                potentiel_rechauffement: Number
            },
            
            climatisation: {
                consommation_kwh: Number,
                emissions_co2_kg: Number,
                efficacite_energetique: String
            },
            
            eclairage: {
                consommation_kwh: Number,
                emissions_co2_kg: Number,
                type_eclairage: {
                    type: String,
                    enum: ['led', 'fluorescent', 'incandescent', 'mixte']
                }
            },
            
            equipements_medicaux: [{
                nom_equipement: String,
                consommation_kwh: Number,
                emissions_co2_kg: Number,
                efficacite_energetique: String
            }]
        },
        
        // Total des émissions
        total_emissions_co2_kg: {
            type: Number,
            default: 0
        },
        
        // Comparaisons et objectifs
        objectif_reduction: {
            pourcentage_reduction: Number,
            date_echeance: Date,
            reference_baseline: {
                annee: Number,
                emissions_reference: Number
            }
        }
    },
    
    // Consommation ressources
    consommation_ressources: {
        eau: {
            consommation_litres: {
                type: Number,
                default: 0
            },
            cout_euros: Number,
            usages: [{
                usage: {
                    type: String,
                    enum: ['nettoyage', 'sanitaire', 'preparation', 'climatisation', 'autre']
                },
                consommation_litres: Number,
                pourcentage_total: Number
            }]
        },
        
        papier: {
            consommation_kg: {
                type: Number,
                default: 0
            },
            pourcentage_recycle: {
                type: Number,
                min: 0,
                max: 100,
                default: 0
            },
            cout_euros: Number
        },
        
        plastique: {
            consommation_kg: {
                type: Number,
                default: 0
            },
            pourcentage_biodegradable: {
                type: Number,
                min: 0,
                max: 100,
                default: 0
            }
        },
        
        produits_chimiques: [{
            nom_produit: String,
            quantite_kg: Number,
            impact_environnemental: {
                type: String,
                enum: ['faible', 'moyen', 'eleve', 'tres_eleve']
            },
            alternative_ecologique: String
        }]
    },
    
    // Initiatives éco-responsables
    initiatives_eco: [{
        nom_initiative: String,
        description: String,
        
        type_initiative: {
            type: String,
            enum: [
                'reduction_energie', 'recyclage', 'transport_vert',
                'produits_durables', 'sensibilisation', 'certification',
                'innovation_verte', 'partenariat_eco'
            ]
        },
        
        date_debut: Date,
        date_fin: Date,
        
        // Investissement et coûts
        investissement_initial: Number,
        cout_fonctionnement_annuel: Number,
        
        // Résultats et impact
        resultats: {
            reduction_co2_kg: Number,
            economie_energie_kwh: Number,
            economie_cout_euros: Number,
            reduction_dechets_kg: Number,
            
            // ROI environnemental
            retour_investissement_mois: Number,
            impact_environnemental_score: {
                type: Number,
                min: 0,
                max: 100
            }
        },
        
        statut: {
            type: String,
            enum: ['planifiee', 'en_cours', 'terminee', 'suspendue', 'annulee'],
            default: 'planifiee'
        }
    }],
    
    // Calculs et analyses
    analyses: {
        // Empreinte carbone
        empreinte_carbone_par_euro_ca: Number,
        empreinte_carbone_par_m2: Number,
        empreinte_carbone_par_employe: Number,
        
        // Comparaisons sectorielles
        comparaison_moyenne_sectorielle: {
            position_percentile: Number,
            ecart_moyenne: Number,
            performance_relative: {
                type: String,
                enum: ['excellente', 'bonne', 'moyenne', 'mauvaise']
            }
        },
        
        // Tendances
        tendances: {
            evolution_emissions_mensuelle: Number, // pourcentage
            evolution_efficacite_energetique: Number,
            progression_initiatives: Number
        },
        
        // Prédictions
        predictions: {
            emissions_fin_annee: Number,
            objectifs_atteignables: Boolean,
            recommandations_ia: [String]
        }
    },
    
    // Certifications et labels
    certifications: [{
        nom_certification: {
            type: String,
            enum: [
                'iso_14001', 'iso_50001', 'cradle_to_cradle',
                'leed', 'hqe', 'breeam', 'label_bee',
                'carbon_neutral', 'b_corp'
            ]
        },
        
        statut_certification: {
            type: String,
            enum: ['en_cours', 'obtenue', 'en_renouvellement', 'expiree'],
            default: 'en_cours'
        },
        
        date_obtention: Date,
        date_expiration: Date,
        organisme_certificateur: String,
        
        score_obtenu: Number,
        score_requis: Number,
        
        actions_amelioration: [{
            action: String,
            echeance: Date,
            responsable: String,
            statut: String
        }]
    }],
    
    // Métadonnées
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    },
    version_calcul: {
        type: String,
        default: '1.0'
    }
});

// Schéma pour la gestion intelligente des déchets
const GestionDechetsSchema = new Schema({
    // Référence pharmacie
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
    },
    
    // Configuration des flux de déchets
    flux_dechets: [{
        nom_flux: String,
        
        type_dechet: {
            type: String,
            enum: [
                'medicaments_perime', 'emballages_primaires', 'emballages_secondaires',
                'seringues', 'aiguilles', 'gants', 'masques',
                'materiel_medical', 'cartouches_encre', 'piles',
                'equipement_electronique', 'verre_pharmaceutique'
            ],
            required: true
        },
        
        // Classification réglementaire
        classification: {
            code_dechet: String, // Code déchet selon nomenclature
            categorie_reglementaire: {
                type: String,
                enum: ['non_dangereux', 'dangereux', 'infectieux', 'radioactif', 'cytotoxique']
            },
            niveau_risque: {
                type: String,
                enum: ['faible', 'moyen', 'eleve', 'tres_eleve']
            }
        },
        
        // Collecte et stockage
        stockage: {
            type_contenant: {
                type: String,
                enum: ['boite_jaune', 'boite_rouge', 'fut', 'sac', 'conteneur_vrac']
            },
            capacite_max_kg: Number,
            duree_stockage_max_jours: Number,
            conditions_stockage: {
                temperature_max: Number,
                humidite_max: Number,
                protection_lumiere: Boolean,
                ventilation_requise: Boolean
            }
        },
        
        // Traitement et élimination
        traitement: {
            prestataire: String,
            methode_elimination: {
                type: String,
                enum: [
                    'incineration_haute_temperature', 'autoclavage', 'broyage_desinfection',
                    'inertage', 'recyclage_matiere', 'valorisation_energetique',
                    'traitement_chimique', 'sterilisation_vapeur'
                ]
            },
            
            cout_traitement_par_kg: Number,
            frequence_collecte: {
                type: String,
                enum: ['quotidienne', 'hebdomadaire', 'bimensuelle', 'mensuelle', 'sur_appel']
            },
            
            certificat_elimination: {
                requis: Boolean,
                numero_certificat: String,
                date_emission: Date
            }
        },
        
        // Objectifs de réduction
        objectifs: {
            reduction_quantite: {
                pourcentage: Number,
                echeance: Date
            },
            taux_recyclage_cible: Number,
            cout_max_par_kg: Number
        }
    }],
    
    // Historique des collectes
    historique_collectes: [{
        date_collecte: {
            type: Date,
            default: Date.now
        },
        
        // Détails de la collecte
        details_collecte: [{
            type_dechet: String,
            quantite_kg: Number,
            nombre_contenants: Number,
            prestataire: String,
            
            // Traçabilité
            numero_bon_collecte: String,
            numero_certificat: String,
            responsable_remise: String,
            photos_avant_collecte: [String],
            
            // Coûts
            cout_collecte: Number,
            cout_traitement: Number,
            cout_total: Number
        }],
        
        // Résultats du traitement
        resultats_traitement: [{
            type_dechet: String,
            methode_traitement: String,
            quantite_traitee_kg: Number,
            quantite_recyclee_kg: Number,
            emissions_co2_evitees_kg: Number,
            
            // Certificats et conformité
            certificat_elimination: String,
            conforme_reglementation: Boolean,
            observations: String
        }],
        
        // Calculs environnementaux
        impact_environnemental: {
            total_co2_evite_kg: Number,
            energie_recuperee_kwh: Number,
            matiere_recyclee_kg: Number,
            reduction_enfouissement_kg: Number
        }
    }],
    
    // Monitoring et alertes
    monitoring: {
        // Capteurs IoT pour contenants
        capteurs_contenants: [{
            id_capteur: String,
            type_conteneur: String,
            
            // Mesures en temps réel
            niveau_remplissage: {
                type: Number,
                min: 0,
                max: 100 // pourcentage
            },
            poids_actuel_kg: Number,
            temperature_c: Number,
            
            // État du capteur
            statut_capteur: {
                type: String,
                enum: ['actif', 'inactif', 'erreur', 'maintenance'],
                default: 'actif'
            },
            
            // Seuils d'alerte
            seuils: {
                remplissage_alerte: {
                    type: Number,
                    default: 80
                },
                remplissage_critique: {
                    type: Number,
                    default: 95
                },
                temperature_max: Number
            },
            
            derniere_lecture: Date,
            prochaine_maintenance: Date
        }],
        
        // Alertes configurées
        alertes: [{
            nom_alerte: String,
            type_alerte: {
                type: String,
                enum: [
                    'conteneur_plein', 'depassement_duree_stockage',
                    'temperature_elevee', 'collecte_retard',
                    'cout_anormal', 'non_conformite'
                ]
            },
            
            // Conditions de déclenchement
            conditions: {
                seuil_declenchement: Number,
                duree_persistance: Number,
                types_dechets_concernes: [String]
            },
            
            // Actions automatiques
            actions: {
                notification_personnel: Boolean,
                email_responsable: Boolean,
                demande_collecte_urgente: Boolean,
                blocage_ajout_dechets: Boolean
            },
            
            statut: {
                type: String,
                enum: ['active', 'inactive'],
                default: 'active'
            }
        }]
    },
    
    // Optimisation IA
    optimisation_ia: {
        // Modèles prédictifs
        modeles_prediction: [{
            nom_modele: String,
            type_prediction: {
                type: String,
                enum: [
                    'volume_dechets', 'frequence_collecte_optimale',
                    'cout_traitement', 'risque_non_conformite'
                ]
            },
            
            // Performance du modèle
            precision_modele: Number,
            derniere_mise_a_jour: Date,
            
            // Prédictions courantes
            predictions: [{
                date_prediction: Date,
                horizon_jours: Number,
                valeur_predite: Number,
                intervalle_confiance: {
                    min: Number,
                    max: Number
                }
            }]
        }],
        
        // Recommandations automatiques
        recommandations: [{
            date_recommandation: {
                type: Date,
                default: Date.now
            },
            
            type_recommandation: {
                type: String,
                enum: [
                    'optimisation_collecte', 'changement_prestataire',
                    'reduction_production', 'amelioration_tri',
                    'investissement_equipement'
                ]
            },
            
            description: String,
            impact_estime: {
                reduction_cout_pourcentage: Number,
                reduction_co2_kg: Number,
                amelioration_efficacite: Number
            },
            
            priorite: {
                type: String,
                enum: ['faible', 'moyenne', 'haute', 'urgente'],
                default: 'moyenne'
            },
            
            statut_implementation: {
                type: String,
                enum: ['en_attente', 'planifiee', 'en_cours', 'terminee', 'rejetee'],
                default: 'en_attente'
            }
        }]
    },
    
    // KPIs et métriques
    kpis: {
        // Métriques de performance
        taux_recyclage_global: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
        },
        
        cout_traitement_par_kg: Number,
        emissions_co2_evitees_totales: Number,
        conformite_reglementaire: {
            type: Number,
            min: 0,
            max: 100,
            default: 100
        },
        
        // Évolution temporelle
        evolution_mensuelle: {
            quantite_dechets: Number,
            cout_traitement: Number,
            taux_recyclage: Number
        },
        
        // Comparaisons
        benchmark_sectoriel: {
            position_percentile: Number,
            ecart_moyenne: Number
        }
    },
    
    // Configuration générale
    configuration: {
        // Paramètres de collecte
        collecte_automatique: {
            active: {
                type: Boolean,
                default: true
            },
            seuil_declenchement: {
                type: Number,
                default: 85 // pourcentage de remplissage
            }
        },
        
        // Intégrations
        integrations: {
            erp_principal: String,
            systeme_comptable: String,
            plateforme_prestataires: String
        },
        
        // Conformité réglementaire
        conformite: {
            verification_automatique: Boolean,
            audit_periodique: {
                frequence_mois: Number,
                prochaine_date: Date
            },
            formations_personnel: {
                frequence_mois: Number,
                derniere_formation: Date
            }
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
    }
});

// Index d'optimisation
TrackingCarboneSchema.index({ pharmacie_id: 1, 'periode_mesure.debut': -1 });
TrackingCarboneSchema.index({ 'periode_mesure.type_periode': 1 });
TrackingCarboneSchema.index({ 'emissions_carbone.total_emissions_co2_kg': 1 });

GestionDechetsSchema.index({ pharmacie_id: 1 });
GestionDechetsSchema.index({ 'historique_collectes.date_collecte': -1 });
GestionDechetsSchema.index({ 'flux_dechets.type_dechet': 1 });

// Méthodes pour TrackingCarbone
TrackingCarboneSchema.methods.calculerEmissionsTotal = function() {
    let total = 0;
    
    // Additionner toutes les sources d'émissions
    const energie = this.emissions_carbone.energie;
    total += energie.electricite.emissions_co2_kg || 0;
    total += energie.gaz.emissions_co2_kg || 0;
    total += energie.chauffage.emissions_co2_kg || 0;
    
    const transport = this.emissions_carbone.transport;
    total += transport.livraisons.emissions_co2_kg || 0;
    total += transport.deplacements_personnel.emissions_co2_kg || 0;
    
    const dechets = this.emissions_carbone.dechets;
    if (dechets.categories) {
        total += dechets.categories.reduce((sum, cat) => sum + (cat.emissions_traitement_co2_kg || 0), 0);
    }
    
    const equipements = this.emissions_carbone.equipements;
    total += equipements.refrigeration?.emissions_co2_kg || 0;
    total += equipements.climatisation?.emissions_co2_kg || 0;
    total += equipements.eclairage?.emissions_co2_kg || 0;
    
    if (equipements.equipements_medicaux) {
        total += equipements.equipements_medicaux.reduce((sum, eq) => sum + (eq.emissions_co2_kg || 0), 0);
    }
    
    this.emissions_carbone.total_emissions_co2_kg = total;
    return total;
};

TrackingCarboneSchema.methods.evaluerPerformanceEnvironnementale = function() {
    const emissions = this.emissions_carbone.total_emissions_co2_kg;
    const objectif = this.emissions_carbone.objectif_reduction?.emissions_reference;
    
    // Simulation d'évaluation basée sur des benchmarks sectoriels
    const moyenneSectorielle = 15000; // kg CO2 par mois pour une pharmacie moyenne
    
    let performance = 'moyenne';
    if (emissions < moyenneSectorielle * 0.7) performance = 'excellente';
    else if (emissions < moyenneSectorielle * 0.85) performance = 'bonne';
    else if (emissions > moyenneSectorielle * 1.3) performance = 'mauvaise';
    
    this.analyses.comparaison_moyenne_sectorielle = {
        position_percentile: Math.max(0, Math.min(100, ((moyenneSectorielle - emissions) / moyenneSectorielle) * 100 + 50)),
        ecart_moyenne: emissions - moyenneSectorielle,
        performance_relative: performance
    };
    
    return performance;
};

TrackingCarboneSchema.methods.genererRecommandationsIA = function() {
    const recommandations = [];
    
    // Analyse des consommations énergétiques
    const electricite = this.emissions_carbone.energie.electricite;
    if (electricite.consommation_kwh > 2000) {
        recommandations.push("Considérer l'installation de panneaux solaires pour réduire la consommation d'électricité du réseau");
    }
    
    // Analyse des déchets
    const dechets = this.emissions_carbone.dechets;
    if (dechets.taux_recyclage < 60) {
        recommandations.push("Améliorer le tri sélectif pour atteindre un taux de recyclage de 80%");
    }
    
    // Analyse du transport
    const transport = this.emissions_carbone.transport.livraisons;
    if (transport.nombre_livraisons > 20) {
        recommandations.push("Optimiser la logistique de livraison en regroupant les commandes");
    }
    
    this.analyses.predictions.recommandations_ia = recommandations;
    return recommandations;
};

// Méthodes pour GestionDechets
GestionDechetsSchema.methods.optimiserFrequenceCollecte = function(typeDechet) {
    const flux = this.flux_dechets.find(f => f.type_dechet === typeDechet);
    if (!flux) return null;
    
    // Analyser l'historique pour optimiser la fréquence
    const historiqueRecent = this.historique_collectes
        .slice(-12) // 12 dernières collectes
        .flatMap(h => h.details_collecte.filter(d => d.type_dechet === typeDechet));
    
    if (historiqueRecent.length === 0) return null;
    
    // Calculer la quantité moyenne par collecte
    const quantiteMoyenne = historiqueRecent.reduce((sum, d) => sum + d.quantite_kg, 0) / historiqueRecent.length;
    const capaciteMax = flux.stockage.capacite_max_kg;
    
    // Recommander une fréquence basée sur le taux de remplissage optimal (80%)
    const joursOptimal = Math.floor((capaciteMax * 0.8) / (quantiteMoyenne / 7)); // estimation quotidienne
    
    let frequenceRecommandee = 'hebdomadaire';
    if (joursOptimal <= 1) frequenceRecommandee = 'quotidienne';
    else if (joursOptimal <= 14) frequenceRecommandee = 'bimensuelle';
    else if (joursOptimal <= 30) frequenceRecommandee = 'mensuelle';
    
    return {
        frequence_actuelle: flux.traitement.frequence_collecte,
        frequence_recommandee: frequenceRecommandee,
        economie_potentielle: this._calculerEconomieFrequence(flux, frequenceRecommandee),
        quantite_moyenne_par_collecte: quantiteMoyenne
    };
};

GestionDechetsSchema.methods._calculerEconomieFrequence = function(flux, nouvelleFrequence) {
    const coutActuelParCollecte = 50; // Simulation
    const collectesActuellesParMois = this._getCollectesParMois(flux.traitement.frequence_collecte);
    const collectesNouvellesParMois = this._getCollectesParMois(nouvelleFrequence);
    
    return (collectesActuellesParMois - collectesNouvellesParMois) * coutActuelParCollecte;
};

GestionDechetsSchema.methods._getCollectesParMois = function(frequence) {
    const mapping = {
        'quotidienne': 30,
        'hebdomadaire': 4,
        'bimensuelle': 2,
        'mensuelle': 1,
        'sur_appel': 1.5
    };
    return mapping[frequence] || 4;
};

GestionDechetsSchema.methods.calculerKPIs = function() {
    // Calculer le taux de recyclage global
    const derniereCollecte = this.historique_collectes[this.historique_collectes.length - 1];
    if (derniereCollecte) {
        const totalTraite = derniereCollecte.details_collecte.reduce((sum, d) => sum + d.quantite_kg, 0);
        const totalRecycle = derniereCollecte.resultats_traitement.reduce((sum, r) => sum + r.quantite_recyclee_kg, 0);
        
        this.kpis.taux_recyclage_global = totalTraite > 0 ? (totalRecycle / totalTraite) * 100 : 0;
    }
    
    // Calculer le coût moyen par kg
    const collectesRecentes = this.historique_collectes.slice(-6); // 6 derniers mois
    if (collectesRecentes.length > 0) {
        const coutTotal = collectesRecentes.reduce((sum, c) => 
            sum + c.details_collecte.reduce((s, d) => s + d.cout_total, 0), 0);
        const quantiteTotal = collectesRecentes.reduce((sum, c) => 
            sum + c.details_collecte.reduce((s, d) => s + d.quantite_kg, 0), 0);
        
        this.kpis.cout_traitement_par_kg = quantiteTotal > 0 ? coutTotal / quantiteTotal : 0;
    }
    
    // Calculer les émissions CO2 évitées
    this.kpis.emissions_co2_evitees_totales = this.historique_collectes.reduce((sum, c) => 
        sum + (c.impact_environnemental?.total_co2_evite_kg || 0), 0);
    
    return this.save();
};

GestionDechetsSchema.methods.genererRapportConformite = function() {
    const rapport = {
        date_rapport: new Date(),
        periode_analyse: {
            debut: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // 3 derniers mois
            fin: new Date()
        },
        conformite_globale: true,
        details_conformite: []
    };
    
    // Vérifier chaque flux de déchets
    this.flux_dechets.forEach(flux => {
        const conformiteFlux = {
            type_dechet: flux.type_dechet,
            conforme: true,
            points_controle: []
        };
        
        // Vérifier les certificats d'élimination
        const collectesRecentes = this.historique_collectes
            .slice(-6)
            .flatMap(h => h.details_collecte.filter(d => d.type_dechet === flux.type_dechet));
        
        const certificatsManquants = collectesRecentes.filter(c => !c.numero_certificat);
        if (certificatsManquants.length > 0) {
            conformiteFlux.conforme = false;
            conformiteFlux.points_controle.push({
                point: 'Certificats d\'élimination',
                conforme: false,
                details: `${certificatsManquants.length} collectes sans certificat`
            });
        }
        
        // Vérifier les durées de stockage
        // Simulation de vérification...
        
        rapport.details_conformite.push(conformiteFlux);
        if (!conformiteFlux.conforme) {
            rapport.conformite_globale = false;
        }
    });
    
    return rapport;
};

// Méthodes statiques
TrackingCarboneSchema.statics.obtenirBenchmarkSectoriel = function(typeActivite) {
    // Simulation de données benchmark
    const benchmarks = {
        'pharmacie_urbaine': { moyenne: 12000, q1: 8000, q3: 16000 },
        'pharmacie_rurale': { moyenne: 8000, q1: 5000, q3: 11000 },
        'parapharmacie': { moyenne: 15000, q1: 10000, q3: 20000 }
    };
    
    return benchmarks[typeActivite] || benchmarks['pharmacie_urbaine'];
};

GestionDechetsSchema.statics.obtenirTauxRecyclage = function(pharmacieId, typeDechet, periodeJours = 90) {
    const dateDebut = new Date(Date.now() - periodeJours * 24 * 60 * 60 * 1000);
    
    return this.aggregate([
        {
            $match: {
                pharmacie_id: mongoose.Types.ObjectId(pharmacieId),
                'historique_collectes.date_collecte': { $gte: dateDebut }
            }
        },
        { $unwind: '$historique_collectes' },
        { $unwind: '$historique_collectes.resultats_traitement' },
        {
            $match: typeDechet ? 
                { 'historique_collectes.resultats_traitement.type_dechet': typeDechet } : {}
        },
        {
            $group: {
                _id: '$historique_collectes.resultats_traitement.type_dechet',
                quantite_totale: { $sum: '$historique_collectes.resultats_traitement.quantite_traitee_kg' },
                quantite_recyclee: { $sum: '$historique_collectes.resultats_traitement.quantite_recyclee_kg' }
            }
        },
        {
            $project: {
                type_dechet: '$_id',
                taux_recyclage: {
                    $multiply: [
                        { $divide: ['$quantite_recyclee', '$quantite_totale'] },
                        100
                    ]
                }
            }
        }
    ]);
};

export const TrackingCarbone = mongoose.model('TrackingCarbone', TrackingCarboneSchema);
export const GestionDechets = mongoose.model('GestionDechets', GestionDechetsSchema);

export { TrackingCarboneSchema, GestionDechetsSchema };