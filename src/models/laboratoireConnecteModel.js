import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les équipements de laboratoire connectés
const EquipementLaboratoireSchema = new Schema({
    // Identification de l'équipement
    nom_equipement: {
        type: String,
        required: 'Le nom de l\'équipement est requis',
        trim: true
    },
    
    code_equipement: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    
    // Spécifications techniques
    specifications: {
        fabricant: String,
        modele: String,
        numero_serie: {
            type: String,
            required: true
        },
        annee_fabrication: Number,
        
        // Caractéristiques techniques
        caracteristiques: {
            type_equipement: {
                type: String,
                enum: [
                    'analyseur_hematologie', 'analyseur_biochimie', 'microscope_connecte',
                    'centrifugeuse_intelligente', 'incubateur_co2', 'automate_immunologie',
                    'spectrometre', 'chromatographe', 'ph_metre', 'balance_precision',
                    'thermocycleur', 'sequenceur_adn', 'cytometre_flux', 'robot_pipetage'
                ],
                required: true
            },
            
            capacite_traitement: {
                echantillons_par_heure: Number,
                volume_max_echantillon: Number,
                types_echantillons: [String]
            },
            
            precision_mesure: {
                resolution: String,
                exactitude: String,
                reproductibilite: String,
                linearite: String
            },
            
            conditions_fonctionnement: {
                temperature_min: Number,
                temperature_max: Number,
                humidite_min: Number,
                humidite_max: Number,
                alimentation_voltage: String,
                consommation_watts: Number
            }
        }
    },
    
    // Connectivité IoT
    connectivite: {
        // Protocoles de communication
        protocoles: [{
            type_protocole: {
                type: String,
                enum: ['wifi', 'ethernet', 'bluetooth', 'zigbee', 'lora', 'cellular', 'rs232', 'usb']
            },
            configuration: Schema.Types.Mixed,
            actif: {
                type: Boolean,
                default: true
            }
        }],
        
        // Adressage réseau
        adresse_ip: String,
        adresse_mac: String,
        identifiant_unique: String,
        
        // Sécurité
        chiffrement: {
            type_chiffrement: {
                type: String,
                enum: ['aes256', 'tls', 'wpa2', 'wpa3', 'none'],
                default: 'aes256'
            },
            certificat_ssl: String,
            cle_api: String,
            authentification_requise: {
                type: Boolean,
                default: true
            }
        },
        
        // État de connexion
        statut_connexion: {
            type: String,
            enum: ['connecte', 'deconnecte', 'erreur', 'maintenance'],
            default: 'deconnecte'
        },
        derniere_connexion: Date,
        qualite_signal: {
            type: Number,
            min: 0,
            max: 100
        }
    },
    
    // Capteurs intégrés
    capteurs: [{
        id_capteur: {
            type: String,
            required: true
        },
        
        type_capteur: {
            type: String,
            enum: [
                'temperature', 'humidite', 'pression', 'ph', 'conductivite',
                'turbidite', 'oxygene_dissous', 'co2', 'vibration',
                'niveau_liquide', 'debit', 'voltage', 'courant',
                'position', 'acceleration', 'luminosite', 'particules'
            ],
            required: true
        },
        
        // Configuration du capteur
        configuration: {
            unite_mesure: String,
            precision: Number,
            plage_mesure: {
                min: Number,
                max: Number
            },
            frequence_lecture: {
                type: Number,
                default: 60 // secondes
            },
            
            // Seuils d'alerte
            seuils: {
                critique_bas: Number,
                alerte_bas: Number,
                alerte_haut: Number,
                critique_haut: Number
            }
        },
        
        // État du capteur
        etat: {
            type: String,
            enum: ['actif', 'inactif', 'erreur', 'calibration', 'maintenance'],
            default: 'actif'
        },
        
        // Calibration
        calibration: {
            derniere_calibration: Date,
            prochaine_calibration: Date,
            precision_actuelle: Number,
            derive_mesuree: Number,
            certificat_calibration: String
        },
        
        // Données en temps réel
        valeur_actuelle: Number,
        timestamp_lecture: Date,
        qualite_signal: Number,
        
        // Historique limité (pour optimiser les performances)
        historique_recent: [{
            valeur: Number,
            timestamp: {
                type: Date,
                default: Date.now
            },
            qualite: Number
        }]
    }],
    
    // Programmes d'analyse automatisés
    programmes_analyse: [{
        nom_programme: String,
        code_programme: String,
        
        // Configuration du programme
        configuration: {
            type_analyse: {
                type: String,
                enum: [
                    'hematologie_complete', 'biochimie_standard', 'immunologie',
                    'microbiologie', 'parasitologie', 'hormonologie',
                    'toxicologie', 'genetique', 'histologie', 'cytologie'
                ]
            },
            
            // Paramètres d'analyse
            parametres: [{
                nom_parametre: String,
                valeur: Schema.Types.Mixed,
                unite: String,
                obligatoire: Boolean
            }],
            
            // Conditions d'exécution
            conditions_execution: {
                temperature_requise: {
                    min: Number,
                    max: Number
                },
                pre_requis: [String],
                duree_estimee_minutes: Number,
                consommables_requis: [String]
            },
            
            // Contrôle qualité
            controle_qualite: {
                echantillon_controle_requis: Boolean,
                seuils_acceptabilite: Schema.Types.Mixed,
                actions_si_echec: [String]
            }
        },
        
        // Résultats types
        resultats_types: [{
            nom_resultat: String,
            type_donnee: {
                type: String,
                enum: ['numerique', 'texte', 'booleen', 'image', 'graphique']
            },
            unite_mesure: String,
            valeurs_normales: {
                min: Number,
                max: Number,
                valeur_reference: String
            }
        }],
        
        // Statistiques d'utilisation
        statistiques: {
            nombre_executions: {
                type: Number,
                default: 0
            },
            derniere_execution: Date,
            taux_reussite: {
                type: Number,
                default: 100
            },
            duree_moyenne_minutes: Number
        },
        
        statut: {
            type: String,
            enum: ['actif', 'inactif', 'test', 'archive'],
            default: 'actif'
        }
    }],
    
    // Maintenance prédictive
    maintenance_predictive: {
        // Modèles d'IA
        modeles_prediction: [{
            nom_modele: String,
            type_prediction: {
                type: String,
                enum: ['panne_imminente', 'usure_composant', 'derive_calibration', 'performance_degradee']
            },
            
            // Variables d'entrée
            variables_entree: [String],
            
            // Performance du modèle
            precision_modele: Number,
            derniere_mise_a_jour: Date,
            nombre_predictions_correctes: Number,
            nombre_faux_positifs: Number,
            
            // Prédictions actuelles
            predictions_actives: [{
                composant_concerne: String,
                probabilite_panne: Number,
                horizon_jours: Number,
                niveau_confiance: Number,
                actions_recommandees: [String],
                date_prediction: Date
            }]
        }],
        
        // Indicateurs de santé
        indicateurs_sante: {
            score_global: {
                type: Number,
                min: 0,
                max: 100,
                default: 100
            },
            
            // Scores par composant
            scores_composants: [{
                nom_composant: String,
                score_sante: Number,
                tendance: {
                    type: String,
                    enum: ['stable', 'degradation', 'amelioration']
                },
                prochaine_intervention: Date
            }],
            
            // Métriques de performance
            disponibilite: Number, // pourcentage
            fiabilite: Number,
            efficacite: Number,
            temps_moyen_entre_pannes: Number // en heures
        },
        
        // Planification maintenance
        planning_maintenance: [{
            type_maintenance: {
                type: String,
                enum: ['preventive', 'corrective', 'predictive', 'ameliorative']
            },
            description: String,
            date_prevue: Date,
            duree_estimee_heures: Number,
            pieces_requises: [String],
            competences_requises: [String],
            cout_estime: Number,
            priorite: {
                type: String,
                enum: ['faible', 'normale', 'haute', 'urgente'],
                default: 'normale'
            },
            statut: {
                type: String,
                enum: ['planifiee', 'en_cours', 'terminee', 'reportee', 'annulee'],
                default: 'planifiee'
            }
        }]
    },
    
    // Intégrations système
    integrations: {
        // Système de gestion de laboratoire (LIMS)
        lims: {
            connecte: Boolean,
            url_api: String,
            version_integration: String,
            derniere_synchronisation: Date,
            methodes_synchronisation: [String]
        },
        
        // ERP principal
        erp: {
            connecte: Boolean,
            type_erp: String,
            identifiant_equipement: String,
            codes_comptables: [String]
        },
        
        // Système de monitoring
        monitoring: {
            plateforme: String,
            dashboard_url: String,
            alertes_configurees: Boolean,
            metriques_exposees: [String]
        },
        
        // APIs externes
        apis_externes: [{
            nom_api: String,
            url: String,
            type_integration: String,
            authentification: Schema.Types.Mixed,
            statut: String
        }]
    },
    
    // Historique des analyses
    historique_analyses: [{
        id_analyse: String,
        date_analyse: {
            type: Date,
            default: Date.now
        },
        
        // Informations sur l'analyse
        programme_utilise: String,
        operateur: String,
        echantillon_id: String,
        type_echantillon: String,
        
        // Conditions d'analyse
        conditions: {
            temperature_ambiante: Number,
            humidite_ambiante: Number,
            version_logiciel: String,
            calibration_valide: Boolean
        },
        
        // Résultats
        resultats: [{
            parametre: String,
            valeur: Schema.Types.Mixed,
            unite: String,
            statut: {
                type: String,
                enum: ['normal', 'anormal', 'critique', 'invalide']
            },
            commentaire: String
        }],
        
        // Contrôle qualité
        controle_qualite: {
            echantillon_controle_ok: Boolean,
            cv_interne: Number,
            biais_mesure: Number,
            conformite_iso: Boolean
        },
        
        // Durée et performance
        duree_analyse_minutes: Number,
        consommables_utilises: [String],
        erreurs_detectees: [String],
        
        // Validation
        valide_par: String,
        date_validation: Date,
        commentaires_validation: String
    }],
    
    // Emplacement physique
    emplacement: {
        pharmacie_id: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie',
            required: true
        },
        
        // Localisation précise
        localisation: {
            batiment: String,
            etage: Number,
            salle: String,
            position: {
                x: Number,
                y: Number,
                z: Number
            }
        },
        
        // Conditions environnementales
        environnement: {
            temperature_ambiante: Number,
            humidite_ambiante: Number,
            pression_atmospherique: Number,
            niveau_vibration: Number,
            qualite_air: String
        }
    },
    
    // Configuration générale
    configuration_generale: {
        // Paramètres d'exploitation
        exploitation: {
            heures_fonctionnement: {
                debut: String,
                fin: String
            },
            jours_fonctionnement: [String],
            mode_economie_energie: Boolean,
            arret_automatique: {
                actif: Boolean,
                delai_inactivite_minutes: Number
            }
        },
        
        // Sécurité et accès
        securite: {
            niveau_acces_requis: {
                type: String,
                enum: ['technicien', 'pharmacien', 'biologiste', 'administrateur'],
                default: 'technicien'
            },
            authentification_biometrique: Boolean,
            log_utilisations: Boolean,
            chiffrement_donnees: Boolean
        },
        
        // Notifications et alertes
        notifications: {
            email_alertes: [String],
            sms_urgences: [String],
            webhook_monitoring: String,
            niveau_alerte_min: {
                type: String,
                enum: ['info', 'warning', 'error', 'critical'],
                default: 'warning'
            }
        }
    },
    
    // État général
    statut_general: {
        type: String,
        enum: ['operationnel', 'maintenance', 'panne', 'installation', 'retire'],
        default: 'installation'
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
    version_logiciel: String,
    derniere_mise_a_jour_systeme: Date
});

// Schéma pour les analyses et résultats de laboratoire
const AnalyseLaboratoireSchema = new Schema({
    // Identification de l'analyse
    numero_analyse: {
        type: String,
        required: true,
        unique: true
    },
    
    // Équipement utilisé
    equipement_id: {
        type: Schema.Types.ObjectId,
        ref: 'EquipementLaboratoire',
        required: true
    },
    
    // Informations sur l'échantillon
    echantillon: {
        id_echantillon: {
            type: String,
            required: true
        },
        
        type_echantillon: {
            type: String,
            enum: [
                'sang_total', 'plasma', 'serum', 'urine', 'selles',
                'salive', 'liquide_cerebrospinal', 'liquide_pleural',
                'biopsie', 'frottis', 'culture_bacterienne', 'adn'
            ],
            required: true
        },
        
        // Informations patient (anonymisées)
        patient: {
            age: Number,
            sexe: {
                type: String,
                enum: ['M', 'F', 'NR']
            },
            poids_kg: Number,
            conditions_particulieres: [String]
        },
        
        // Prélèvement
        prelevement: {
            date_prelevement: Date,
            site_prelevement: String,
            conditions_prelevement: String,
            conservateur_utilise: String,
            temperature_conservation: Number
        },
        
        // Transport et stockage
        transport: {
            date_reception: Date,
            conditions_transport: String,
            duree_transport_heures: Number,
            temperature_transport: Number,
            integrite_echantillon: {
                type: String,
                enum: ['integre', 'partiellement_degrade', 'degrade', 'non_conforme'],
                default: 'integre'
            }
        }
    },
    
    // Prescription et demande
    prescription: {
        medecin_prescripteur: String,
        specialite_medecin: String,
        date_prescription: Date,
        
        // Analyses demandées
        analyses_demandees: [{
            code_analyse: String,
            nom_analyse: String,
            priorite: {
                type: String,
                enum: ['routine', 'urgent', 'tres_urgent', 'stat'],
                default: 'routine'
            },
            indication_clinique: String
        }],
        
        // Informations cliniques
        informations_cliniques: {
            diagnostic_provisoire: String,
            symptomes: [String],
            traitements_en_cours: [String],
            allergies_connues: [String],
            antecedents: [String]
        }
    },
    
    // Exécution de l'analyse
    execution: {
        date_debut: Date,
        date_fin: Date,
        duree_totale_minutes: Number,
        
        // Personnel impliqué
        operateur_principal: String,
        techniciens: [String],
        superviseur: String,
        
        // Programme d'analyse utilisé
        programme_analyse: String,
        version_programme: String,
        
        // Conditions d'analyse
        conditions_analyse: {
            temperature_laboratoire: Number,
            humidite_laboratoire: Number,
            pression_atmospherique: Number,
            qualite_reagents: String,
            calibration_equipement: {
                valide: Boolean,
                date_derniere_calibration: Date,
                derive_mesuree: Number
            }
        },
        
        // Contrôles qualité
        controles_qualite: [{
            type_controle: {
                type: String,
                enum: ['blanc', 'etalon', 'controle_interne', 'controle_externe', 'duplication']
            },
            valeur_attendue: Number,
            valeur_mesuree: Number,
            ecart_relatif: Number,
            conforme: Boolean,
            commentaire: String
        }],
        
        // Incidents et observations
        incidents: [{
            type_incident: String,
            description: String,
            action_corrective: String,
            impact_resultat: Boolean
        }]
    },
    
    // Résultats détaillés
    resultats: [{
        // Identification du paramètre
        code_parametre: String,
        nom_parametre: String,
        abreviation: String,
        
        // Valeur mesurée
        valeur_numerique: Number,
        valeur_texte: String,
        unite_mesure: String,
        
        // Incertitude et qualité
        incertitude_mesure: Number,
        coefficient_variation: Number,
        limite_detection: Number,
        limite_quantification: Number,
        
        // Références et interprétation
        valeurs_reference: {
            min_normale: Number,
            max_normale: Number,
            min_pathologique: Number,
            max_pathologique: Number,
            commentaire_reference: String
        },
        
        interpretation: {
            statut: {
                type: String,
                enum: ['normal', 'limite_inf', 'limite_sup', 'diminue', 'augmente', 'pathologique'],
                default: 'normal'
            },
            niveau_criticite: {
                type: String,
                enum: ['normal', 'surveillance', 'anormal', 'critique', 'panic_value']
            },
            commentaire_bio: String,
            recommandations: [String]
        },
        
        // Métadonnées techniques
        methode_analyse: String,
        principe_analytique: String,
        reactifs_utilises: [String],
        duree_analyse_minutes: Number,
        
        // Traçabilité
        numero_lot_reactif: String,
        date_expiration_reactif: Date,
        operateur_technique: String,
        timestamp_mesure: Date
    }],
    
    // Validation et certification
    validation: {
        // Validation technique
        validation_technique: {
            valide_par: String,
            date_validation: Date,
            controles_verifices: Boolean,
            coherence_resultats: Boolean,
            commentaire_technique: String
        },
        
        // Validation biologique
        validation_biologique: {
            valide_par: String,
            date_validation: Date,
            interpretation_clinique: String,
            recommandations_cliniques: [String],
            necessite_complement: Boolean,
            analyses_complementaires: [String]
        },
        
        // Validation finale
        validation_finale: {
            valide_par: String,
            date_validation: Date,
            compte_rendu_final: String,
            diffusion_autorisee: Boolean
        }
    },
    
    // Traçabilité et conformité
    tracabilite: {
        // Chaîne de custody
        chaine_custody: [{
            etape: String,
            responsable: String,
            date_heure: Date,
            conditions: String,
            signature_electronique: String
        }],
        
        // Conformité réglementaire
        conformite: {
            norme_iso_15189: Boolean,
            bonnes_pratiques_labo: Boolean,
            cofrac_conforme: Boolean,
            archivage_reglementaire: {
                duree_conservation_ans: Number,
                support_archivage: String,
                reference_archivage: String
            }
        },
        
        // Audit trail
        audit_trail: [{
            action: String,
            utilisateur: String,
            timestamp: Date,
            donnees_modifiees: Schema.Types.Mixed,
            raison_modification: String
        }]
    },
    
    // Communications et diffusion
    communication: {
        // Transmission résultats
        transmission: {
            mode_transmission: {
                type: String,
                enum: ['electronique', 'papier', 'telephonique', 'mixte']
            },
            destinataires: [{
                type_destinataire: String,
                nom: String,
                adresse_email: String,
                telephone: String,
                date_envoi: Date,
                accuse_reception: Boolean
            }],
            urgence_communication: Boolean,
            rappel_automatique: Boolean
        },
        
        // Alertes générées
        alertes_generees: [{
            type_alerte: {
                type: String,
                enum: ['valeur_critique', 'delta_check', 'incohérence', 'panique_value']
            },
            message_alerte: String,
            niveau_urgence: String,
            destinataires_alertes: [String],
            date_generation: Date,
            acquittee: Boolean
        }]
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
    
    // État de l'analyse
    statut_analyse: {
        type: String,
        enum: [
            'en_attente', 'en_cours', 'terminee', 'validee',
            'transmise', 'archivee', 'annulee', 'a_reprendre'
        ],
        default: 'en_attente'
    }
});

// Index d'optimisation
EquipementLaboratoireSchema.index({ code_equipement: 1 });
EquipementLaboratoireSchema.index({ 'emplacement.pharmacie_id': 1, statut_general: 1 });
EquipementLaboratoireSchema.index({ 'specifications.caracteristiques.type_equipement': 1 });
EquipementLaboratoireSchema.index({ 'connectivite.statut_connexion': 1 });

AnalyseLaboratoireSchema.index({ numero_analyse: 1 });
AnalyseLaboratoireSchema.index({ equipement_id: 1, 'execution.date_debut': -1 });
AnalyseLaboratoireSchema.index({ 'echantillon.type_echantillon': 1, statut_analyse: 1 });
AnalyseLaboratoireSchema.index({ 'prescription.analyses_demandees.priorite': 1, 'execution.date_debut': 1 });

// Méthodes pour EquipementLaboratoire
EquipementLaboratoireSchema.methods.demarrerAnalyse = function(programmeCode, parametres) {
    const programme = this.programmes_analyse.find(p => p.code_programme === programmeCode);
    if (!programme) {
        throw new Error('Programme d\'analyse non trouvé');
    }
    
    if (this.statut_general !== 'operationnel') {
        throw new Error('Équipement non opérationnel');
    }
    
    // Vérifier les conditions préalables
    const conditionsOk = this._verifierConditionsAnalyse(programme, parametres);
    if (!conditionsOk.valide) {
        throw new Error(`Conditions non remplies: ${conditionsOk.raison}`);
    }
    
    // Démarrer l'analyse
    const nouvelleAnalyse = {
        id_analyse: this._genererIdAnalyse(),
        programme_utilise: programmeCode,
        date_debut: new Date(),
        parametres_utilises: parametres,
        statut: 'en_cours'
    };
    
    // Mettre à jour les statistiques du programme
    programme.statistiques.nombre_executions += 1;
    programme.statistiques.derniere_execution = new Date();
    
    return this.save().then(() => nouvelleAnalyse);
};

EquipementLaboratoireSchema.methods._verifierConditionsAnalyse = function(programme, parametres) {
    // Vérifier la température
    const tempActuelle = this._obtenirTemperatureActuelle();
    const tempRequise = programme.configuration.conditions_execution.temperature_requise;
    
    if (tempRequise && (tempActuelle < tempRequise.min || tempActuelle > tempRequise.max)) {
        return {
            valide: false,
            raison: `Température ${tempActuelle}°C hors limites (${tempRequise.min}-${tempRequise.max}°C)`
        };
    }
    
    // Vérifier la calibration
    const calibrationValide = this._verifierCalibration();
    if (!calibrationValide) {
        return {
            valide: false,
            raison: 'Calibration expirée ou invalide'
        };
    }
    
    return { valide: true };
};

EquipementLaboratoireSchema.methods._obtenirTemperatureActuelle = function() {
    const capteurTemp = this.capteurs.find(c => c.type_capteur === 'temperature' && c.etat === 'actif');
    return capteurTemp ? capteurTemp.valeur_actuelle : 20; // Valeur par défaut
};

EquipementLaboratoireSchema.methods._verifierCalibration = function() {
    const maintenant = new Date();
    return this.capteurs.every(capteur => {
        if (capteur.calibration.prochaine_calibration) {
            return capteur.calibration.prochaine_calibration > maintenant;
        }
        return true;
    });
};

EquipementLaboratoireSchema.methods._genererIdAnalyse = function() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `${this.code_equipement}-${timestamp}-${random}`.toUpperCase();
};

EquipementLaboratoireSchema.methods.predireMaintenanceNecessaire = function() {
    const predictions = [];
    
    // Analyser les données des capteurs pour détecter des tendances
    this.capteurs.forEach(capteur => {
        if (capteur.historique_recent.length >= 10) {
            const tendance = this._analyserTendanceCapteur(capteur);
            if (tendance.maintenance_necessaire) {
                predictions.push({
                    composant: `Capteur ${capteur.type_capteur}`,
                    probabilite_panne: tendance.probabilite,
                    horizon_jours: tendance.jours_avant_panne,
                    raison: tendance.raison
                });
            }
        }
    });
    
    return predictions;
};

EquipementLaboratoireSchema.methods._analyserTendanceCapteur = function(capteur) {
    const historique = capteur.historique_recent.slice(-10);
    const valeurs = historique.map(h => h.valeur);
    
    // Calcul simple de tendance (régression linéaire simplifiée)
    const n = valeurs.length;
    const sumX = n * (n - 1) / 2;
    const sumY = valeurs.reduce((a, b) => a + b, 0);
    const sumXY = valeurs.reduce((sum, val, i) => sum + val * i, 0);
    const sumX2 = n * (n - 1) * (2 * n - 1) / 6;
    
    const pente = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const derive = Math.abs(pente);
    
    // Détecter une dérive significative
    const seuilDerive = (capteur.configuration.plage_mesure.max - capteur.configuration.plage_mesure.min) * 0.01; // 1% de la plage
    
    if (derive > seuilDerive) {
        const joursAvantPanne = Math.max(7, Math.floor(seuilDerive * 5 / derive));
        return {
            maintenance_necessaire: true,
            probabilite: Math.min(95, derive / seuilDerive * 50),
            jours_avant_panne: joursAvantPanne,
            raison: `Dérive détectée: ${derive.toFixed(4)} ${capteur.configuration.unite_mesure}/lecture`
        };
    }
    
    return { maintenance_necessaire: false };
};

EquipementLaboratoireSchema.methods.genererRapportPerformance = function(periodeJours = 30) {
    const dateDebut = new Date(Date.now() - periodeJours * 24 * 60 * 60 * 1000);
    
    // Calculer les métriques de performance
    const analysesTotales = this.historique_analyses.filter(a => a.date_analyse >= dateDebut).length;
    const analysesReussies = this.historique_analyses.filter(a => 
        a.date_analyse >= dateDebut && a.resultats.length > 0
    ).length;
    
    const tauxReussite = analysesTotales > 0 ? (analysesReussies / analysesTotales) * 100 : 0;
    
    // Calculer le temps de fonctionnement
    const totalMinutes = periodeJours * 24 * 60;
    const minutesAnalyse = this.historique_analyses
        .filter(a => a.date_analyse >= dateDebut)
        .reduce((sum, a) => sum + (a.duree_analyse_minutes || 0), 0);
    
    const tauxUtilisation = (minutesAnalyse / totalMinutes) * 100;
    
    return {
        periode: { debut: dateDebut, fin: new Date(), jours: periodeJours },
        analyses: { total: analysesTotales, reussies: analysesReussies, taux_reussite: tauxReussite },
        utilisation: { minutes_actives: minutesAnalyse, taux_utilisation: tauxUtilisation },
        maintenance: this.maintenance_predictive.indicateurs_sante,
        recommandations: this._genererRecommandationsPerformance(tauxReussite, tauxUtilisation)
    };
};

EquipementLaboratoireSchema.methods._genererRecommandationsPerformance = function(tauxReussite, tauxUtilisation) {
    const recommandations = [];
    
    if (tauxReussite < 95) {
        recommandations.push('Vérifier la calibration et effectuer une maintenance préventive');
    }
    
    if (tauxUtilisation > 80) {
        recommandations.push('Considérer l\'acquisition d\'un équipement supplémentaire pour réduire la charge');
    } else if (tauxUtilisation < 30) {
        recommandations.push('Optimiser la planification des analyses pour améliorer l\'efficacité');
    }
    
    return recommandations;
};

// Méthodes pour AnalyseLaboratoire
AnalyseLaboratoireSchema.methods.validerResultatsTechniques = function(validateur, commentaire) {
    if (this.statut_analyse !== 'terminee') {
        throw new Error('L\'analyse doit être terminée avant validation technique');
    }
    
    // Effectuer les contrôles automatiques
    const controlesOk = this._verifierControlesQualite();
    if (!controlesOk.valide) {
        throw new Error(`Contrôles qualité non conformes: ${controlesOk.raison}`);
    }
    
    // Enregistrer la validation technique
    this.validation.validation_technique = {
        valide_par: validateur,
        date_validation: new Date(),
        controles_verifices: true,
        coherence_resultats: this._verifierCoherenceResultats(),
        commentaire_technique: commentaire
    };
    
    // Ajouter à l'audit trail
    this.tracabilite.audit_trail.push({
        action: 'validation_technique',
        utilisateur: validateur,
        timestamp: new Date(),
        raison_modification: 'Validation technique des résultats'
    });
    
    return this.save();
};

AnalyseLaboratoireSchema.methods._verifierControlesQualite = function() {
    const controles = this.execution.controles_qualite;
    const controlesNonConformes = controles.filter(c => !c.conforme);
    
    if (controlesNonConformes.length > 0) {
        return {
            valide: false,
            raison: `${controlesNonConformes.length} contrôle(s) non conforme(s)`
        };
    }
    
    return { valide: true };
};

AnalyseLaboratoireSchema.methods._verifierCoherenceResultats = function() {
    // Vérifications basiques de cohérence
    const resultatsNumeriques = this.resultats.filter(r => r.valeur_numerique !== undefined);
    
    // Vérifier que les valeurs sont dans les plages possibles
    const valeursIncoherentes = resultatsNumeriques.filter(r => {
        if (r.limite_detection && r.valeur_numerique < r.limite_detection) return true;
        if (r.valeurs_reference.max_normale && r.valeur_numerique > r.valeurs_reference.max_normale * 10) return true;
        return false;
    });
    
    return valeursIncoherentes.length === 0;
};

AnalyseLaboratoireSchema.methods.detecterValeursAlerte = function() {
    const alertes = [];
    
    this.resultats.forEach(resultat => {
        // Vérifier les valeurs critiques
        if (resultat.interpretation.niveau_criticite === 'panic_value') {
            alertes.push({
                type_alerte: 'panique_value',
                parametre: resultat.nom_parametre,
                valeur: resultat.valeur_numerique,
                seuil: resultat.valeurs_reference.max_pathologique,
                urgence: 'immediate'
            });
        } else if (resultat.interpretation.niveau_criticite === 'critique') {
            alertes.push({
                type_alerte: 'valeur_critique',
                parametre: resultat.nom_parametre,
                valeur: resultat.valeur_numerique,
                urgence: 'haute'
            });
        }
    });
    
    // Enregistrer les alertes détectées
    if (alertes.length > 0) {
        this.communication.alertes_generees = alertes.map(alerte => ({
            ...alerte,
            date_generation: new Date(),
            acquittee: false
        }));
    }
    
    return alertes;
};

// Méthodes statiques
EquipementLaboratoireSchema.statics.obtenirEquipementsConnectes = function(pharmacieId) {
    return this.find({
        'emplacement.pharmacie_id': pharmacieId,
        'connectivite.statut_connexion': 'connecte',
        statut_general: 'operationnel'
    }).select('nom_equipement code_equipement specifications.caracteristiques.type_equipement connectivite.qualite_signal');
};

AnalyseLaboratoireSchema.statics.obtenirStatistiquesLaboratoire = function(pharmacieId, periodeJours = 30) {
    const dateDebut = new Date(Date.now() - periodeJours * 24 * 60 * 60 * 1000);
    
    return this.aggregate([
        {
            $lookup: {
                from: 'equipementlaboratoires',
                localField: 'equipement_id',
                foreignField: '_id',
                as: 'equipement'
            }
        },
        {
            $match: {
                'equipement.emplacement.pharmacie_id': mongoose.Types.ObjectId(pharmacieId),
                'execution.date_debut': { $gte: dateDebut }
            }
        },
        {
            $group: {
                _id: '$echantillon.type_echantillon',
                nombre_analyses: { $sum: 1 },
                duree_moyenne: { $avg: '$execution.duree_totale_minutes' },
                taux_reussite: {
                    $avg: {
                        $cond: [{ $eq: ['$statut_analyse', 'validee'] }, 1, 0]
                    }
                }
            }
        }
    ]);
};

export const EquipementLaboratoire = mongoose.model('EquipementLaboratoire', EquipementLaboratoireSchema);
export const AnalyseLaboratoire = mongoose.model('AnalyseLaboratoire', AnalyseLaboratoireSchema);

export { EquipementLaboratoireSchema, AnalyseLaboratoireSchema };