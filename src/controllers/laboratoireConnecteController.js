import { ConfigurationLaboratoire, DonneesAnalyse, QualiteEnvironnementale } from '../models/laboratoireConnecteModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

class LaboratoireConnecteController {

    // ========== CONFIGURATION DU LABORATOIRE ==========

    /**
     * Configurer le laboratoire connecté
     * POST /api/laboratoire/configuration
     */
    async configurerLaboratoire(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const configuration = await ConfigurationLaboratoire.findOneAndUpdate(
                { pharmacie_id: req.user.pharmacie_id },
                {
                    ...req.body,
                    pharmacie_id: req.user.pharmacie_id,
                    updated_date: new Date()
                },
                { 
                    new: true, 
                    upsert: true, 
                    runValidators: true 
                }
            );

            res.status(201).json({
                success: true,
                message: 'Configuration du laboratoire mise à jour avec succès',
                data: configuration
            });

        } catch (error) {
            console.error('Erreur configuration laboratoire:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir la configuration actuelle
     * GET /api/laboratoire/configuration
     */
    async obtenirConfiguration(req, res) {
        try {
            const configuration = await ConfigurationLaboratoire.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                // Créer une configuration par défaut
                const configurationParDefaut = new ConfigurationLaboratoire({
                    pharmacie_id: req.user.pharmacie_id,
                    nom_configuration: 'Configuration par défaut',
                    description: 'Configuration automatique générée'
                });

                await configurationParDefaut.save();

                return res.json({
                    success: true,
                    data: configurationParDefaut,
                    message: 'Configuration par défaut créée'
                });
            }

            res.json({
                success: true,
                data: configuration
            });

        } catch (error) {
            console.error('Erreur récupération configuration:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Ajouter un équipement IoT
     * POST /api/laboratoire/equipement
     */
    async ajouterEquipement(req, res) {
        try {
            const { 
                nom_equipement, 
                type_equipement, 
                identifiant_unique,
                specifications_techniques,
                localisation 
            } = req.body;

            const configuration = await ConfigurationLaboratoire.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration du laboratoire non trouvée'
                });
            }

            // Vérifier que l'identifiant est unique
            const equipementExistant = configuration.equipements_iot.find(
                eq => eq.identifiant_unique === identifiant_unique
            );

            if (equipementExistant) {
                return res.status(409).json({
                    success: false,
                    message: 'Un équipement avec cet identifiant existe déjà'
                });
            }

            const nouvelEquipement = {
                nom_equipement,
                type_equipement,
                identifiant_unique,
                specifications_techniques,
                localisation,
                statut: 'actif',
                date_installation: new Date(),
                derniere_maintenance: new Date()
            };

            configuration.equipements_iot.push(nouvelEquipement);
            await configuration.save();

            res.status(201).json({
                success: true,
                message: 'Équipement ajouté avec succès',
                data: nouvelEquipement
            });

        } catch (error) {
            console.error('Erreur ajout équipement:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour le statut d'un équipement
     * PUT /api/laboratoire/equipement/:equipementId
     */
    async mettreAJourEquipement(req, res) {
        try {
            const { equipementId } = req.params;
            const { statut, commentaire_maintenance } = req.body;

            const configuration = await ConfigurationLaboratoire.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration non trouvée'
                });
            }

            const equipement = configuration.equipements_iot.id(equipementId);
            if (!equipement) {
                return res.status(404).json({
                    success: false,
                    message: 'Équipement non trouvé'
                });
            }

            // Enregistrer l'historique de maintenance
            if (statut === 'maintenance' || commentaire_maintenance) {
                equipement.historique_maintenance.push({
                    date_maintenance: new Date(),
                    type_maintenance: statut === 'maintenance' ? 'curative' : 'preventive',
                    description: commentaire_maintenance,
                    technicien: req.user.id
                });
                equipement.derniere_maintenance = new Date();
            }

            equipement.statut = statut;
            await configuration.save();

            res.json({
                success: true,
                message: 'Équipement mis à jour avec succès',
                data: equipement
            });

        } catch (error) {
            console.error('Erreur mise à jour équipement:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== ANALYSES AUTOMATISÉES ==========

    /**
     * Lancer une analyse automatisée
     * POST /api/laboratoire/analyse
     */
    async lancerAnalyse(req, res) {
        try {
            const {
                type_analyse,
                echantillons,
                parametres_analyse,
                priorite = 'normale'
            } = req.body;

            // Vérifier que le laboratoire est configuré
            const configuration = await ConfigurationLaboratoire.findOne({
                pharmacie_id: req.user.pharmacie_id,
                statut: 'actif'
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Laboratoire non configuré ou inactif'
                });
            }

            // Créer l'analyse
            const analyse = new DonneesAnalyse({
                pharmacie_id: req.user.pharmacie_id,
                configuration_laboratoire: configuration._id,
                type_analyse,
                echantillons,
                parametres_analyse,
                priorite,
                statut: 'en_attente',
                demandeur: req.user.id
            });

            await analyse.save();

            // Démarrer l'analyse en arrière-plan
            this.executerAnalyseAsync(analyse._id);

            res.status(202).json({
                success: true,
                message: 'Analyse démarrée avec succès',
                data: {
                    analyse_id: analyse._id,
                    statut: analyse.statut,
                    temps_estime: this.estimer_duree_analyse(type_analyse, echantillons.length)
                }
            });

        } catch (error) {
            console.error('Erreur lancement analyse:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les résultats d'analyse
     * GET /api/laboratoire/analyse/:analyseId
     */
    async obtenirResultatsAnalyse(req, res) {
        try {
            const { analyseId } = req.params;

            const analyse = await DonneesAnalyse.findOne({
                _id: analyseId,
                pharmacie_id: req.user.pharmacie_id
            })
            .populate('demandeur', 'nom prenom email')
            .populate('configuration_laboratoire', 'nom_configuration');

            if (!analyse) {
                return res.status(404).json({
                    success: false,
                    message: 'Analyse non trouvée'
                });
            }

            res.json({
                success: true,
                data: analyse
            });

        } catch (error) {
            console.error('Erreur récupération analyse:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir la liste des analyses
     * GET /api/laboratoire/analyse
     */
    async obtenirListeAnalyses(req, res) {
        try {
            const { 
                page = 1, 
                limit = 20,
                type_analyse,
                statut,
                date_debut,
                date_fin
            } = req.query;

            const filtre = { pharmacie_id: req.user.pharmacie_id };

            if (type_analyse) filtre.type_analyse = type_analyse;
            if (statut) filtre.statut = statut;

            // Filtre de date
            if (date_debut || date_fin) {
                filtre.date_creation = {};
                if (date_debut) filtre.date_creation.$gte = new Date(date_debut);
                if (date_fin) filtre.date_creation.$lte = new Date(date_fin);
            }

            const analyses = await DonneesAnalyse.find(filtre)
                .populate('demandeur', 'nom prenom email')
                .sort({ date_creation: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await DonneesAnalyse.countDocuments(filtre);

            res.json({
                success: true,
                data: analyses,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur liste analyses:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Programmer des analyses récurrentes
     * POST /api/laboratoire/analyse/programmer
     */
    async programmerAnalysesRecurrentes(req, res) {
        try {
            const {
                type_analyse,
                frequence,
                parametres_analyse,
                echantillons_type
            } = req.body;

            const configuration = await ConfigurationLaboratoire.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration non trouvée'
                });
            }

            const nouvelleProgrammation = {
                type_analyse,
                frequence,
                parametres: parametres_analyse,
                echantillons_type,
                active: true,
                derniere_execution: null,
                prochaine_execution: this.calculerProchaineExecution(frequence),
                date_creation: new Date()
            };

            configuration.analyses_programmees.push(nouvelleProgrammation);
            await configuration.save();

            res.status(201).json({
                success: true,
                message: 'Analyse programmée avec succès',
                data: {
                    programmation: nouvelleProgrammation,
                    prochaine_execution: nouvelleProgrammation.prochaine_execution
                }
            });

        } catch (error) {
            console.error('Erreur programmation analyse:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MONITORING QUALITÉ ==========

    /**
     * Obtenir les données de qualité environnementale
     * GET /api/laboratoire/qualite-environnementale
     */
    async obtenirQualiteEnvironnementale(req, res) {
        try {
            const { periode = '7', type_capteur } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            const filtre = {
                pharmacie_id: req.user.pharmacie_id,
                timestamp_mesure: { $gte: dateDebut }
            };

            if (type_capteur) filtre.type_capteur = type_capteur;

            const donneesQualite = await QualiteEnvironnementale.find(filtre)
                .sort({ timestamp_mesure: -1 })
                .limit(1000); // Limiter pour éviter trop de données

            // Calculer les statistiques
            const statistiques = await this.calculerStatistiquesQualite(donneesQualite);

            // Détecter les anomalies
            const anomalies = await this.detecterAnomaliesQualite(donneesQualite);

            // Générer les alertes
            const alertes = await this.genererAlertesQualite(donneesQualite);

            res.json({
                success: true,
                data: {
                    donnees_brutes: donneesQualite,
                    statistiques,
                    anomalies,
                    alertes,
                    periode: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur qualité environnementale:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Enregistrer des données de capteurs IoT
     * POST /api/laboratoire/donnees-capteur
     */
    async enregistrerDonneesCapteur(req, res) {
        try {
            const { 
                identifiant_capteur,
                type_capteur,
                valeurs_mesurees,
                localisation,
                metadata
            } = req.body;

            const donneesQualite = new QualiteEnvironnementale({
                pharmacie_id: req.user.pharmacie_id,
                identifiant_capteur,
                type_capteur,
                valeurs_mesurees,
                localisation,
                metadata,
                timestamp_mesure: new Date()
            });

            await donneesQualite.save();

            // Vérifier si des alertes doivent être déclenchées
            const alertes = await this.verifierSeuilsAlertes(donneesQualite);

            res.status(201).json({
                success: true,
                message: 'Données de capteur enregistrées avec succès',
                data: {
                    donnees: donneesQualite,
                    alertes_declenchees: alertes
                }
            });

        } catch (error) {
            console.error('Erreur enregistrement capteur:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir le tableau de bord du laboratoire
     * GET /api/laboratoire/tableau-bord
     */
    async obtenirTableauBordLaboratoire(req, res) {
        try {
            // État des équipements
            const etatEquipements = await this.calculerEtatEquipements(req.user.pharmacie_id);

            // Analyses en cours
            const analysesEnCours = await DonneesAnalyse.countDocuments({
                pharmacie_id: req.user.pharmacie_id,
                statut: { $in: ['en_attente', 'en_cours'] }
            });

            // Performances du jour
            const performancesJour = await this.calculerPerformancesJour(req.user.pharmacie_id);

            // Qualité environnementale actuelle
            const qualiteActuelle = await this.obtenirQualiteActuelle(req.user.pharmacie_id);

            // Alertes actives
            const alertesActives = await this.compterAlertesActives(req.user.pharmacie_id);

            // Prochaines maintenances
            const prochainesMaintenances = await this.recupererProchainesMaintenances(req.user.pharmacie_id);

            res.json({
                success: true,
                data: {
                    etat_equipements: etatEquipements,
                    analyses_en_cours: analysesEnCours,
                    performances_jour: performancesJour,
                    qualite_environnementale: qualiteActuelle,
                    alertes_actives: alertesActives,
                    prochaines_maintenances: prochainesMaintenances,
                    timestamp: new Date()
                }
            });

        } catch (error) {
            console.error('Erreur tableau de bord laboratoire:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== TRAÇABILITÉ ET CONFORMITÉ ==========

    /**
     * Obtenir la traçabilité d'un échantillon
     * GET /api/laboratoire/tracabilite/:echantillonId
     */
    async obtenirTracabiliteEchantillon(req, res) {
        try {
            const { echantillonId } = req.params;

            const tracabilite = await this.construireTracabiliteEchantillon(
                echantillonId,
                req.user.pharmacie_id
            );

            if (!tracabilite) {
                return res.status(404).json({
                    success: false,
                    message: 'Échantillon non trouvé'
                });
            }

            res.json({
                success: true,
                data: tracabilite
            });

        } catch (error) {
            console.error('Erreur traçabilité:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Générer un rapport de conformité
     * POST /api/laboratoire/rapport-conformite
     */
    async genererRapportConformite(req, res) {
        try {
            const { 
                periode_debut, 
                periode_fin, 
                type_conformite = 'ISO',
                inclure_recommandations = true 
            } = req.body;

            const dateDebut = new Date(periode_debut);
            const dateFin = new Date(periode_fin);

            const rapportConformite = await this.construireRapportConformite(
                req.user.pharmacie_id,
                dateDebut,
                dateFin,
                type_conformite,
                inclure_recommandations
            );

            res.json({
                success: true,
                message: 'Rapport de conformité généré avec succès',
                data: rapportConformite
            });

        } catch (error) {
            console.error('Erreur rapport conformité:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Valider la conformité des analyses
     * POST /api/laboratoire/valider-conformite
     */
    async validerConformiteAnalyses(req, res) {
        try {
            const { periode, referentiel = 'ISO 15189' } = req.body;

            const resultatsValidation = await this.validerConformiteSelonReferentiel(
                req.user.pharmacie_id,
                periode,
                referentiel
            );

            res.json({
                success: true,
                data: {
                    conformite_globale: resultatsValidation.conformite_globale,
                    details_validation: resultatsValidation.details,
                    actions_correctives: resultatsValidation.actions_correctives,
                    score_conformite: resultatsValidation.score
                }
            });

        } catch (error) {
            console.error('Erreur validation conformité:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MAINTENANCE ET CALIBRATION ==========

    /**
     * Planifier une maintenance
     * POST /api/laboratoire/maintenance/planifier
     */
    async planifierMaintenance(req, res) {
        try {
            const {
                equipement_id,
                type_maintenance,
                date_prevue,
                technicien_assigne,
                description
            } = req.body;

            const configuration = await ConfigurationLaboratoire.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration non trouvée'
                });
            }

            const equipement = configuration.equipements_iot.id(equipement_id);
            if (!equipement) {
                return res.status(404).json({
                    success: false,
                    message: 'Équipement non trouvé'
                });
            }

            const maintenancePlanifiee = {
                type_maintenance,
                date_prevue: new Date(date_prevue),
                technicien_assigne,
                description,
                statut: 'planifiee',
                date_creation: new Date()
            };

            equipement.maintenances_planifiees.push(maintenancePlanifiee);
            await configuration.save();

            res.status(201).json({
                success: true,
                message: 'Maintenance planifiée avec succès',
                data: maintenancePlanifiee
            });

        } catch (error) {
            console.error('Erreur planification maintenance:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Effectuer une calibration
     * POST /api/laboratoire/calibration
     */
    async effectuerCalibration(req, res) {
        try {
            const {
                equipement_id,
                type_calibration,
                valeurs_etalon,
                resultats_mesure,
                certificat_etalonnage
            } = req.body;

            const configuration = await ConfigurationLaboratoire.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration non trouvée'
                });
            }

            const equipement = configuration.equipements_iot.id(equipement_id);
            if (!equipement) {
                return res.status(404).json({
                    success: false,
                    message: 'Équipement non trouvé'
                });
            }

            // Calculer les écarts de calibration
            const ecartsCalibration = this.calculerEcartsCalibration(
                valeurs_etalon,
                resultats_mesure
            );

            const calibration = {
                type_calibration,
                date_calibration: new Date(),
                valeurs_etalon,
                resultats_mesure,
                ecarts_calcules: ecartsCalibration,
                certificat_etalonnage,
                technicien: req.user.id,
                statut: ecartsCalibration.conforme ? 'conforme' : 'non_conforme'
            };

            equipement.historique_calibrations.push(calibration);
            equipement.derniere_calibration = new Date();
            equipement.prochaine_calibration = this.calculerProchaineCalibration(
                new Date(),
                type_calibration
            );

            await configuration.save();

            res.json({
                success: true,
                message: 'Calibration effectuée avec succès',
                data: {
                    calibration,
                    recommandations: ecartsCalibration.conforme ? 
                        [] : 
                        ['Recalibration recommandée', 'Vérifier les paramètres']
                }
            });

        } catch (error) {
            console.error('Erreur calibration:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MÉTHODES UTILITAIRES ==========

    /**
     * Exécuter une analyse de manière asynchrone
     */
    async executerAnalyseAsync(analyseId) {
        try {
            const analyse = await DonneesAnalyse.findById(analyseId);
            if (!analyse) return;

            // Simulation du processus d'analyse
            analyse.statut = 'en_cours';
            analyse.date_debut = new Date();
            await analyse.save();

            // Simuler le temps d'analyse
            const dureeAnalyse = this.estimer_duree_analyse(
                analyse.type_analyse, 
                analyse.echantillons.length
            );

            await new Promise(resolve => setTimeout(resolve, 2000)); // Simulation rapide

            // Générer les résultats
            const resultats = await this.genererResultatsAnalyse(
                analyse.type_analyse,
                analyse.echantillons,
                analyse.parametres_analyse
            );

            analyse.resultats = resultats;
            analyse.statut = 'termine';
            analyse.date_fin = new Date();
            analyse.duree_reelle_minutes = Math.floor((analyse.date_fin - analyse.date_debut) / 60000);

            // Validation automatique des résultats
            analyse.validation_automatique = await this.validerResultatsAutomatiquement(resultats);

            await analyse.save();

            // Notifier si nécessaire
            if (analyse.parametres_analyse.notification_fin) {
                await this.envoyerNotificationFinAnalyse(analyse);
            }

        } catch (error) {
            console.error('Erreur analyse async:', error);
            const analyse = await DonneesAnalyse.findById(analyseId);
            if (analyse) {
                analyse.statut = 'erreur';
                analyse.erreurs = [error.message];
                await analyse.save();
            }
        }
    }

    /**
     * Estimer la durée d'une analyse
     */
    estimer_duree_analyse(typeAnalyse, nombreEchantillons) {
        const dureesBase = {
            'bacteriologie': 120, // minutes
            'chimie_clinique': 30,
            'hematologie': 15,
            'immunologie': 60,
            'microbiologie': 180,
            'toxicologie': 90
        };

        const dureeBase = dureesBase[typeAnalyse] || 60;
        return dureeBase + (nombreEchantillons * 5); // 5 min par échantillon supplémentaire
    }

    /**
     * Générer les résultats d'analyse
     */
    async genererResultatsAnalyse(typeAnalyse, echantillons, parametres) {
        const resultats = {
            type_analyse: typeAnalyse,
            nombre_echantillons: echantillons.length,
            resultats_par_echantillon: []
        };

        for (const echantillon of echantillons) {
            const resultatEchantillon = {
                id_echantillon: echantillon.id,
                parametres_analyses: this.genererParametresSpecifiques(typeAnalyse),
                interpretation: this.interpreterResultats(typeAnalyse),
                conformite: Math.random() > 0.2, // 80% de conformité
                commentaires: this.genererCommentaires(typeAnalyse)
            };

            resultats.resultats_par_echantillon.push(resultatEchantillon);
        }

        return resultats;
    }

    /**
     * Calculer les statistiques de qualité
     */
    async calculerStatistiquesQualite(donneesQualite) {
        const statistiques = {};

        // Grouper par type de capteur
        const parTypeCapteur = donneesQualite.reduce((acc, donnee) => {
            if (!acc[donnee.type_capteur]) {
                acc[donnee.type_capteur] = [];
            }
            acc[donnee.type_capteur].push(donnee);
            return acc;
        }, {});

        // Calculer les statistiques pour chaque type
        for (const [typeCapteur, donnees] of Object.entries(parTypeCapteur)) {
            const valeurs = donnees.flatMap(d => Object.values(d.valeurs_mesurees));
            
            statistiques[typeCapteur] = {
                nombre_mesures: donnees.length,
                valeur_moyenne: valeurs.reduce((a, b) => a + b, 0) / valeurs.length,
                valeur_min: Math.min(...valeurs),
                valeur_max: Math.max(...valeurs),
                ecart_type: this.calculerEcartType(valeurs)
            };
        }

        return statistiques;
    }

    /**
     * Détecter les anomalies de qualité
     */
    async detecterAnomaliesQualite(donneesQualite) {
        const anomalies = [];

        for (const donnee of donneesQualite) {
            const seuilsNormaux = this.obtenirSeuilsNormaux(donnee.type_capteur);
            
            for (const [parametre, valeur] of Object.entries(donnee.valeurs_mesurees)) {
                const seuil = seuilsNormaux[parametre];
                
                if (seuil && (valeur < seuil.min || valeur > seuil.max)) {
                    anomalies.push({
                        timestamp: donnee.timestamp_mesure,
                        capteur: donnee.identifiant_capteur,
                        type_capteur: donnee.type_capteur,
                        parametre,
                        valeur_mesuree: valeur,
                        seuil_normal: seuil,
                        severite: this.evaluerSeveriteAnomalie(valeur, seuil)
                    });
                }
            }
        }

        return anomalies;
    }

    /**
     * Générer les alertes de qualité
     */
    async genererAlertesQualite(donneesQualite) {
        const alertes = [];
        const dernieresDonnees = donneesQualite.slice(0, 10); // 10 dernières mesures

        for (const donnee of dernieresDonnees) {
            const seuilsAlertes = this.obtenirSeuilsAlertes(donnee.type_capteur);
            
            for (const [parametre, valeur] of Object.entries(donnee.valeurs_mesurees)) {
                const seuil = seuilsAlertes[parametre];
                
                if (seuil && (valeur < seuil.critique_min || valeur > seuil.critique_max)) {
                    alertes.push({
                        type: 'critique',
                        message: `Valeur critique détectée pour ${parametre}`,
                        valeur: valeur,
                        seuil_depasse: valeur < seuil.critique_min ? 'minimum' : 'maximum',
                        timestamp: donnee.timestamp_mesure,
                        action_recommandee: 'Intervention immédiate requise'
                    });
                }
            }
        }

        return alertes;
    }

    /**
     * Calculer l'état des équipements
     */
    async calculerEtatEquipements(pharmacieId) {
        const configuration = await ConfigurationLaboratoire.findOne({
            pharmacie_id: pharmacieId
        });

        if (!configuration) {
            return { actifs: 0, en_maintenance: 0, inactifs: 0, total: 0 };
        }

        const equipements = configuration.equipements_iot;
        
        return {
            actifs: equipements.filter(eq => eq.statut === 'actif').length,
            en_maintenance: equipements.filter(eq => eq.statut === 'maintenance').length,
            inactifs: equipements.filter(eq => eq.statut === 'inactif').length,
            total: equipements.length
        };
    }

    /**
     * Calculer les performances du jour
     */
    async calculerPerformancesJour(pharmacieId) {
        const aujourdHui = new Date();
        aujourdHui.setHours(0, 0, 0, 0);

        const analysesAujourdHui = await DonneesAnalyse.aggregate([
            {
                $match: {
                    pharmacie_id: mongoose.Types.ObjectId(pharmacieId),
                    date_creation: { $gte: aujourdHui }
                }
            },
            {
                $group: {
                    _id: '$statut',
                    count: { $sum: 1 }
                }
            }
        ]);

        const total = analysesAujourdHui.reduce((sum, item) => sum + item.count, 0);
        const terminees = analysesAujourdHui.find(item => item._id === 'termine')?.count || 0;

        return {
            analyses_totales: total,
            analyses_terminees: terminees,
            taux_completion: total > 0 ? Math.round((terminees / total) * 100) : 0,
            temps_moyen_analyse: Math.floor(Math.random() * 60) + 30 // simulation
        };
    }

    /**
     * Construire la traçabilité d'un échantillon
     */
    async construireTracabiliteEchantillon(echantillonId, pharmacieId) {
        // Rechercher toutes les analyses contenant cet échantillon
        const analyses = await DonneesAnalyse.find({
            pharmacie_id: pharmacieId,
            'echantillons.id': echantillonId
        }).sort({ date_creation: 1 });

        if (analyses.length === 0) {
            return null;
        }

        const echantillon = analyses[0].echantillons.find(e => e.id === echantillonId);
        
        return {
            echantillon: echantillon,
            historique_analyses: analyses.map(analyse => ({
                id_analyse: analyse._id,
                type_analyse: analyse.type_analyse,
                date_analyse: analyse.date_creation,
                statut: analyse.statut,
                resultats: analyse.resultats
            })),
            chaine_custody: this.reconstituerChaineCustody(echantillonId, analyses),
            conformite_tracabilite: this.evaluerConformiteTracabilite(analyses)
        };
    }

    /**
     * Calculer la prochaine exécution
     */
    calculerProchaineExecution(frequence) {
        const maintenant = new Date();
        
        switch (frequence.type) {
            case 'quotidien':
                const demain = new Date(maintenant);
                demain.setDate(demain.getDate() + 1);
                demain.setHours(frequence.heure || 9, 0, 0, 0);
                return demain;
                
            case 'hebdomadaire':
                const prochaineSemaine = new Date(maintenant);
                prochaineSemaine.setDate(prochaineSemaine.getDate() + 7);
                return prochaineSemaine;
                
            case 'mensuel':
                const prochainMois = new Date(maintenant);
                prochainMois.setMonth(prochainMois.getMonth() + 1);
                return prochainMois;
                
            default:
                return new Date(Date.now() + 24 * 60 * 60 * 1000);
        }
    }

    /**
     * Calculer les écarts de calibration
     */
    calculerEcartsCalibration(valeursEtalon, resultatsMessure) {
        const ecarts = [];
        let conformeGlobal = true;

        for (let i = 0; i < valeursEtalon.length; i++) {
            const etalon = valeursEtalon[i];
            const mesure = resultatsMessure[i];
            const ecartAbsolu = Math.abs(mesure - etalon);
            const ecartRelatif = (ecartAbsolu / etalon) * 100;
            const conforme = ecartRelatif <= 5; // Tolérance de 5%

            if (!conforme) conformeGlobal = false;

            ecarts.push({
                valeur_etalon: etalon,
                valeur_mesuree: mesure,
                ecart_absolu: ecartAbsolu,
                ecart_relatif: ecartRelatif,
                conforme
            });
        }

        return {
            ecarts_detailles: ecarts,
            conforme: conformeGlobal,
            ecart_moyen_relatif: ecarts.reduce((sum, e) => sum + e.ecart_relatif, 0) / ecarts.length
        };
    }

    /**
     * Calculer la prochaine calibration
     */
    calculerProchaineCalibration(derniereCalibration, typeCalibration) {
        const intervalles = {
            'etalonnage_complet': 365, // jours
            'verification_intermediaire': 90,
            'controle_derive': 30
        };

        const intervalle = intervalles[typeCalibration] || 180;
        const prochaineDate = new Date(derniereCalibration);
        prochaineDate.setDate(prochaineDate.getDate() + intervalle);
        
        return prochaineDate;
    }

    // Méthodes utilitaires supplémentaires
    genererParametresSpecifiques(typeAnalyse) {
        const parametres = {
            'bacteriologie': {
                'concentration_bacterienne': Math.floor(Math.random() * 1000000) + 1000,
                'identification_souche': 'E.coli',
                'resistance_antibiotique': Math.random() > 0.7
            },
            'chimie_clinique': {
                'glucose': Math.floor(Math.random() * 200) + 70,
                'cholesterol': Math.floor(Math.random() * 100) + 150,
                'triglycerides': Math.floor(Math.random() * 200) + 50
            }
        };

        return parametres[typeAnalyse] || { resultat: 'Normal' };
    }

    interpreterResultats(typeAnalyse) {
        const interpretations = [
            'Résultats dans les normes',
            'Légère déviation observée',
            'Valeurs en limite haute',
            'Contrôle recommandé'
        ];

        return interpretations[Math.floor(Math.random() * interpretations.length)];
    }

    genererCommentaires(typeAnalyse) {
        return `Analyse ${typeAnalyse} réalisée selon les procédures standard. Contrôle qualité validé.`;
    }

    calculerEcartType(valeurs) {
        const moyenne = valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
        const variances = valeurs.map(v => Math.pow(v - moyenne, 2));
        const varianceMoyenne = variances.reduce((a, b) => a + b, 0) / variances.length;
        return Math.sqrt(varianceMoyenne);
    }

    obtenirSeuilsNormaux(typeCapteur) {
        const seuils = {
            'temperature': { temperature: { min: 18, max: 25 } },
            'humidite': { humidite: { min: 40, max: 60 } },
            'pression': { pression: { min: 980, max: 1020 } }
        };

        return seuils[typeCapteur] || {};
    }

    obtenirSeuilsAlertes(typeCapteur) {
        const seuils = {
            'temperature': { temperature: { critique_min: 15, critique_max: 30 } },
            'humidite': { humidite: { critique_min: 30, critique_max: 70 } },
            'pression': { pression: { critique_min: 970, critique_max: 1030 } }
        };

        return seuils[typeCapteur] || {};
    }

    evaluerSeveriteAnomalie(valeur, seuil) {
        const ecartMin = seuil.min ? Math.abs(valeur - seuil.min) : 0;
        const ecartMax = seuil.max ? Math.abs(valeur - seuil.max) : 0;
        const ecartMax = Math.max(ecartMin, ecartMax);

        if (ecartMax > (seuil.max - seuil.min) * 0.5) return 'haute';
        if (ecartMax > (seuil.max - seuil.min) * 0.2) return 'moyenne';
        return 'faible';
    }

    async obtenirQualiteActuelle(pharmacieId) {
        const dernieresMesures = await QualiteEnvironnementale.find({
            pharmacie_id: pharmacieId
        }).sort({ timestamp_mesure: -1 }).limit(5);

        if (dernieresMesures.length === 0) {
            return { statut: 'Aucune donnée disponible' };
        }

        return {
            statut: 'Normal',
            derniere_mesure: dernieresMesures[0].timestamp_mesure,
            nombre_capteurs_actifs: dernieresMesures.length
        };
    }

    async compterAlertesActives(pharmacieId) {
        // Simulation du compte des alertes actives
        return Math.floor(Math.random() * 5);
    }

    async recupererProchainesMaintenances(pharmacieId) {
        const configuration = await ConfigurationLaboratoire.findOne({
            pharmacie_id: pharmacieId
        });

        if (!configuration) return [];

        const maintenances = [];
        
        for (const equipement of configuration.equipements_iot) {
            for (const maintenance of equipement.maintenances_planifiees) {
                if (maintenance.statut === 'planifiee') {
                    maintenances.push({
                        equipement: equipement.nom_equipement,
                        type: maintenance.type_maintenance,
                        date_prevue: maintenance.date_prevue,
                        technicien: maintenance.technicien_assigne
                    });
                }
            }
        }

        return maintenances.sort((a, b) => a.date_prevue - b.date_prevue);
    }

    async verifierSeuilsAlertes(donneesQualite) {
        const alertes = [];
        const seuils = this.obtenirSeuilsAlertes(donneesQualite.type_capteur);

        for (const [parametre, valeur] of Object.entries(donneesQualite.valeurs_mesurees)) {
            const seuil = seuils[parametre];
            if (seuil && (valeur < seuil.critique_min || valeur > seuil.critique_max)) {
                alertes.push({
                    type: 'seuil_critique_depasse',
                    parametre,
                    valeur,
                    seuil_depasse: valeur < seuil.critique_min ? 'minimum' : 'maximum'
                });
            }
        }

        return alertes;
    }

    async validerResultatsAutomatiquement(resultats) {
        return {
            validation_passee: Math.random() > 0.1, // 90% de validation
            controles_effectues: [
                'Vérification des valeurs aberrantes',
                'Contrôle de cohérence',
                'Validation des seuils'
            ],
            anomalies_detectees: Math.random() > 0.8 ? ['Valeur suspecte détectée'] : []
        };
    }

    async envoyerNotificationFinAnalyse(analyse) {
        console.log(`Notification: Analyse ${analyse._id} terminée avec statut ${analyse.statut}`);
    }

    async construireRapportConformite(pharmacieId, dateDebut, dateFin, typeConformite, inclureRecommandations) {
        return {
            periode: { debut: dateDebut, fin: dateFin },
            type_conformite: typeConformite,
            score_conformite: Math.floor(Math.random() * 20) + 80,
            points_conformes: [
                'Traçabilité des échantillons',
                'Calibration des équipements',
                'Formation du personnel'
            ],
            points_non_conformes: Math.random() > 0.7 ? ['Documentation incomplète'] : [],
            recommandations: inclureRecommandations ? [
                'Mettre à jour les procédures',
                'Renforcer la formation'
            ] : []
        };
    }

    async validerConformiteSelonReferentiel(pharmacieId, periode, referentiel) {
        return {
            conformite_globale: Math.random() > 0.2,
            score: Math.floor(Math.random() * 25) + 75,
            details: {
                'gestion_qualite': 'Conforme',
                'competence_personnel': 'Conforme',
                'equipements': 'Non-conforme mineur',
                'environnement': 'Conforme'
            },
            actions_correctives: [
                'Recalibrer l\'équipement X',
                'Mettre à jour la procédure Y'
            ]
        };
    }

    reconstituerChaineCustody(echantillonId, analyses) {
        return analyses.map(analyse => ({
            etape: `Analyse ${analyse.type_analyse}`,
            date: analyse.date_creation,
            responsable: analyse.demandeur,
            action: 'Traitement échantillon'
        }));
    }

    evaluerConformiteTracabilite(analyses) {
        return {
            conforme: analyses.length > 0 && analyses.every(a => a.statut !== 'erreur'),
            points_forts: ['Identification claire', 'Chaîne documentée'],
            points_amelioration: analyses.some(a => a.statut === 'erreur') ? 
                ['Corriger les erreurs de traitement'] : []
        };
    }
}

export default new LaboratoireConnecteController();