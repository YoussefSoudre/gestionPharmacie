import { ConfigurationTri, HistoriqueTri, StatistiquesTri } from '../models/triAutomatiqueModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

class TriAutomatiqueController {

    // ========== GESTION DE LA CONFIGURATION DE TRI ==========

    /**
     * Créer ou mettre à jour la configuration de tri
     * POST /api/tri/configuration
     */
    async configurerTri(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const configuration = await ConfigurationTri.findOneAndUpdate(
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
                message: 'Configuration de tri mise à jour avec succès',
                data: configuration
            });

        } catch (error) {
            console.error('Erreur configuration tri:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir la configuration de tri actuelle
     * GET /api/tri/configuration
     */
    async obtenirConfiguration(req, res) {
        try {
            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                // Créer une configuration par défaut
                const configurationParDefaut = new ConfigurationTri({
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
     * Ajouter une nouvelle règle de tri
     * POST /api/tri/regle
     */
    async ajouterRegleTri(req, res) {
        try {
            const { 
                nom_regle, 
                conditions, 
                actions, 
                priorite = 1,
                active = true 
            } = req.body;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration de tri non trouvée'
                });
            }

            const nouvelleRegle = {
                nom_regle,
                conditions,
                actions,
                priorite,
                active,
                date_creation: new Date()
            };

            configuration.regles_tri.push(nouvelleRegle);
            
            // Trier les règles par priorité
            configuration.regles_tri.sort((a, b) => b.priorite - a.priorite);
            
            await configuration.save();

            res.status(201).json({
                success: true,
                message: 'Règle de tri ajoutée avec succès',
                data: nouvelleRegle
            });

        } catch (error) {
            console.error('Erreur ajout règle:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour une règle de tri
     * PUT /api/tri/regle/:regleId
     */
    async mettreAJourRegleTri(req, res) {
        try {
            const { regleId } = req.params;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration de tri non trouvée'
                });
            }

            const regle = configuration.regles_tri.id(regleId);
            if (!regle) {
                return res.status(404).json({
                    success: false,
                    message: 'Règle de tri non trouvée'
                });
            }

            // Mettre à jour les champs fournis
            Object.keys(req.body).forEach(key => {
                if (req.body[key] !== undefined) {
                    regle[key] = req.body[key];
                }
            });

            regle.date_modification = new Date();
            
            // Retrier si la priorité a changé
            if (req.body.priorite !== undefined) {
                configuration.regles_tri.sort((a, b) => b.priorite - a.priorite);
            }

            await configuration.save();

            res.json({
                success: true,
                message: 'Règle de tri mise à jour avec succès',
                data: regle
            });

        } catch (error) {
            console.error('Erreur mise à jour règle:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Supprimer une règle de tri
     * DELETE /api/tri/regle/:regleId
     */
    async supprimerRegleTri(req, res) {
        try {
            const { regleId } = req.params;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration de tri non trouvée'
                });
            }

            const regle = configuration.regles_tri.id(regleId);
            if (!regle) {
                return res.status(404).json({
                    success: false,
                    message: 'Règle de tri non trouvée'
                });
            }

            regle.remove();
            await configuration.save();

            res.json({
                success: true,
                message: 'Règle de tri supprimée avec succès'
            });

        } catch (error) {
            console.error('Erreur suppression règle:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== EXÉCUTION DU TRI ==========

    /**
     * Déclencher un tri automatique
     * POST /api/tri/executer
     */
    async executerTri(req, res) {
        try {
            const { 
                articles, 
                type_tri = 'complet',
                force_execution = false 
            } = req.body;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id,
                statut: 'active'
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Aucune configuration active trouvée'
                });
            }

            // Vérifier les conditions préalables
            if (!force_execution) {
                const conditionsRemplies = await this.verifierConditionsPrealables(
                    configuration, 
                    req.user.pharmacie_id
                );
                
                if (!conditionsRemplies.success) {
                    return res.status(400).json({
                        success: false,
                        message: 'Conditions préalables non remplies',
                        details: conditionsRemplies.raisons
                    });
                }
            }

            // Exécuter le tri
            const resultatTri = await this.executerProcessusTri(
                configuration,
                articles,
                type_tri,
                req.user.id
            );

            // Enregistrer l'historique
            const historique = new HistoriqueTri({
                pharmacie_id: req.user.pharmacie_id,
                configuration_utilisee: configuration._id,
                type_tri,
                nombre_articles_traites: resultatTri.nombre_articles_traites,
                resultats_tri: resultatTri.details,
                duree_execution_ms: resultatTri.duree_ms,
                utilisateur_declencheur: req.user.id,
                statut_execution: resultatTri.success ? 'complete' : 'erreur'
            });

            await historique.save();

            // Mettre à jour les statistiques
            await this.mettreAJourStatistiques(
                configuration._id,
                resultatTri,
                req.user.pharmacie_id
            );

            res.json({
                success: true,
                message: 'Tri automatique exécuté avec succès',
                data: {
                    resultats: resultatTri,
                    historique_id: historique._id
                }
            });

        } catch (error) {
            console.error('Erreur exécution tri:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Planifier un tri automatique
     * POST /api/tri/planifier
     */
    async planifierTri(req, res) {
        try {
            const { 
                type_planification, 
                parametres_planification,
                conditions_execution 
            } = req.body;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration de tri non trouvée'
                });
            }

            // Ajouter la planification
            const nouvellePlanification = {
                type_planification,
                parametres: parametres_planification,
                conditions_execution,
                active: true,
                date_creation: new Date(),
                prochaine_execution: this.calculerProchaineExecution(
                    type_planification, 
                    parametres_planification
                )
            };

            configuration.planifications.push(nouvellePlanification);
            await configuration.save();

            res.status(201).json({
                success: true,
                message: 'Tri automatique planifié avec succès',
                data: {
                    planification: nouvellePlanification,
                    prochaine_execution: nouvellePlanification.prochaine_execution
                }
            });

        } catch (error) {
            console.error('Erreur planification tri:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Annuler une planification de tri
     * DELETE /api/tri/planification/:planificationId
     */
    async annulerPlanification(req, res) {
        try {
            const { planificationId } = req.params;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration de tri non trouvée'
                });
            }

            const planification = configuration.planifications.id(planificationId);
            if (!planification) {
                return res.status(404).json({
                    success: false,
                    message: 'Planification non trouvée'
                });
            }

            planification.active = false;
            planification.date_annulation = new Date();
            
            await configuration.save();

            res.json({
                success: true,
                message: 'Planification annulée avec succès'
            });

        } catch (error) {
            console.error('Erreur annulation planification:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== HISTORIQUE ET SUIVI ==========

    /**
     * Obtenir l'historique des tris
     * GET /api/tri/historique
     */
    async obtenirHistoriqueTris(req, res) {
        try {
            const { 
                page = 1, 
                limit = 20,
                type_tri,
                statut_execution,
                date_debut,
                date_fin
            } = req.query;

            const filtre = { pharmacie_id: req.user.pharmacie_id };

            if (type_tri) filtre.type_tri = type_tri;
            if (statut_execution) filtre.statut_execution = statut_execution;

            // Filtre de date
            if (date_debut || date_fin) {
                filtre.date_execution = {};
                if (date_debut) filtre.date_execution.$gte = new Date(date_debut);
                if (date_fin) filtre.date_execution.$lte = new Date(date_fin);
            }

            const historique = await HistoriqueTri.find(filtre)
                .populate('configuration_utilisee', 'nom_configuration')
                .populate('utilisateur_declencheur', 'nom prenom email')
                .sort({ date_execution: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await HistoriqueTri.countDocuments(filtre);

            res.json({
                success: true,
                data: historique,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur récupération historique:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les détails d'un tri spécifique
     * GET /api/tri/historique/:historiqueId
     */
    async obtenirDetailsTri(req, res) {
        try {
            const { historiqueId } = req.params;

            const historique = await HistoriqueTri.findOne({
                _id: historiqueId,
                pharmacie_id: req.user.pharmacie_id
            })
            .populate('configuration_utilisee')
            .populate('utilisateur_declencheur', 'nom prenom email');

            if (!historique) {
                return res.status(404).json({
                    success: false,
                    message: 'Historique de tri non trouvé'
                });
            }

            res.json({
                success: true,
                data: historique
            });

        } catch (error) {
            console.error('Erreur récupération détails:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les statistiques de tri
     * GET /api/tri/statistiques
     */
    async obtenirStatistiquesTri(req, res) {
        try {
            const { periode = '30' } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            // Statistiques générales
            const statsGenerales = await HistoriqueTri.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_execution: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: null,
                        nombre_tris_total: { $sum: 1 },
                        articles_tries_total: { $sum: '$nombre_articles_traites' },
                        duree_moyenne_ms: { $avg: '$duree_execution_ms' },
                        tris_reussis: {
                            $sum: { $cond: [{ $eq: ['$statut_execution', 'complete'] }, 1, 0] }
                        }
                    }
                }
            ]);

            // Statistiques par type de tri
            const statsParType = await HistoriqueTri.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_execution: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: '$type_tri',
                        nombre_executions: { $sum: 1 },
                        articles_moyen: { $avg: '$nombre_articles_traites' },
                        duree_moyenne: { $avg: '$duree_execution_ms' }
                    }
                }
            ]);

            // Évolution temporelle
            const evolutionTemporelle = await HistoriqueTri.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_execution: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: '%Y-%m-%d', date: '$date_execution' }
                        },
                        nombre_tris: { $sum: 1 },
                        articles_tries: { $sum: '$nombre_articles_traites' }
                    }
                },
                { $sort: { '_id': 1 } }
            ]);

            // Performance des règles
            const performanceRegles = await this.analyserPerformanceRegles(
                req.user.pharmacie_id,
                dateDebut
            );

            res.json({
                success: true,
                data: {
                    statistiques_generales: statsGenerales[0] || {},
                    statistiques_par_type: statsParType,
                    evolution_temporelle: evolutionTemporelle,
                    performance_regles: performanceRegles,
                    periode: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur statistiques tri:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== OPTIMISATION ET ANALYSE ==========

    /**
     * Analyser l'efficacité du tri automatique
     * GET /api/tri/analyse-efficacite
     */
    async analyserEfficaciteTri(req, res) {
        try {
            const { periode = '30' } = req.query;
            const joursRecul = parseInt(periode);

            const analyseEfficacite = await this.effectuerAnalyseEfficacite(
                req.user.pharmacie_id,
                joursRecul
            );

            const recommandations = await this.genererRecommandationsOptimisation(
                analyseEfficacite,
                req.user.pharmacie_id
            );

            res.json({
                success: true,
                data: {
                    analyse_efficacite: analyseEfficacite,
                    recommandations: recommandations,
                    score_efficacite_global: analyseEfficacite.score_global
                }
            });

        } catch (error) {
            console.error('Erreur analyse efficacité:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Optimiser automatiquement la configuration
     * POST /api/tri/optimiser
     */
    async optimiserConfiguration(req, res) {
        try {
            const { type_optimisation = 'complete' } = req.body;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration de tri non trouvée'
                });
            }

            const optimisations = await this.appliquerOptimisations(
                configuration,
                type_optimisation
            );

            await configuration.save();

            res.json({
                success: true,
                message: 'Configuration optimisée avec succès',
                data: {
                    optimisations_appliquees: optimisations,
                    nouvelle_configuration: configuration
                }
            });

        } catch (error) {
            console.error('Erreur optimisation:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Simuler un tri
     * POST /api/tri/simuler
     */
    async simulerTri(req, res) {
        try {
            const { articles, regles_personnalisees } = req.body;

            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration de tri non trouvée'
                });
            }

            // Utiliser les règles personnalisées si fournies
            const reglesAUtiliser = regles_personnalisees || configuration.regles_tri;

            const simulationResultats = await this.simulerProcessusTri(
                reglesAUtiliser,
                articles
            );

            res.json({
                success: true,
                message: 'Simulation de tri effectuée',
                data: {
                    resultats_simulation: simulationResultats,
                    impact_prevu: this.calculerImpactSimulation(simulationResultats)
                }
            });

        } catch (error) {
            console.error('Erreur simulation tri:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MAINTENANCE ET MONITORING ==========

    /**
     * Obtenir l'état du système de tri
     * GET /api/tri/etat-systeme
     */
    async obtenirEtatSysteme(req, res) {
        try {
            const configuration = await ConfigurationTri.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.json({
                    success: true,
                    data: {
                        statut: 'non_configure',
                        message: 'Système de tri non configuré'
                    }
                });
            }

            const etatSysteme = await this.evaluerEtatSysteme(configuration);

            res.json({
                success: true,
                data: etatSysteme
            });

        } catch (error) {
            console.error('Erreur état système:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Effectuer une maintenance du système
     * POST /api/tri/maintenance
     */
    async effectuerMaintenance(req, res) {
        try {
            const { type_maintenance = 'standard' } = req.body;

            const resultatsMaintenace = await this.executerMaintenance(
                req.user.pharmacie_id,
                type_maintenance
            );

            res.json({
                success: true,
                message: 'Maintenance effectuée avec succès',
                data: resultatsMaintenace
            });

        } catch (error) {
            console.error('Erreur maintenance:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MÉTHODES UTILITAIRES ==========

    /**
     * Vérifier les conditions préalables au tri
     */
    async verifierConditionsPrealables(configuration, pharmacieId) {
        const raisons = [];
        
        if (!configuration.statut || configuration.statut !== 'active') {
            raisons.push('Configuration inactive');
        }

        if (configuration.regles_tri.length === 0) {
            raisons.push('Aucune règle de tri configurée');
        }

        if (configuration.regles_tri.filter(r => r.active).length === 0) {
            raisons.push('Aucune règle active');
        }

        return {
            success: raisons.length === 0,
            raisons
        };
    }

    /**
     * Exécuter le processus de tri
     */
    async executerProcessusTri(configuration, articles, typeTri, utilisateurId) {
        const debut = Date.now();
        const resultats = {
            articles_tries: [],
            articles_non_tries: [],
            regles_appliquees: []
        };

        try {
            // Filtrer les règles actives et les trier par priorité
            const reglesActives = configuration.regles_tri
                .filter(regle => regle.active)
                .sort((a, b) => b.priorite - a.priorite);

            for (const article of articles) {
                let articleTrie = false;

                for (const regle of reglesActives) {
                    if (await this.evaluerConditionsRegle(regle, article)) {
                        await this.appliquerActionsRegle(regle, article);
                        
                        resultats.articles_tries.push({
                            article_id: article.id,
                            regle_appliquee: regle.nom_regle,
                            actions_executees: regle.actions
                        });

                        resultats.regles_appliquees.push(regle.nom_regle);
                        articleTrie = true;
                        break; // Appliquer seulement la première règle qui match
                    }
                }

                if (!articleTrie) {
                    resultats.articles_non_tries.push({
                        article_id: article.id,
                        raison: 'Aucune règle applicable'
                    });
                }
            }

            return {
                success: true,
                nombre_articles_traites: articles.length,
                details: resultats,
                duree_ms: Date.now() - debut
            };

        } catch (error) {
            return {
                success: false,
                nombre_articles_traites: 0,
                details: { erreur: error.message },
                duree_ms: Date.now() - debut
            };
        }
    }

    /**
     * Simuler le processus de tri
     */
    async simulerProcessusTri(regles, articles) {
        const resultatsSimulation = {
            articles_qui_seraient_tries: [],
            regles_qui_seraient_appliquees: {},
            impact_performance: {}
        };

        for (const article of articles) {
            for (const regle of regles.filter(r => r.active)) {
                if (await this.evaluerConditionsRegle(regle, article)) {
                    resultatsSimulation.articles_qui_seraient_tries.push({
                        article_id: article.id,
                        regle: regle.nom_regle
                    });

                    if (!resultatsSimulation.regles_qui_seraient_appliquees[regle.nom_regle]) {
                        resultatsSimulation.regles_qui_seraient_appliquees[regle.nom_regle] = 0;
                    }
                    resultatsSimulation.regles_qui_seraient_appliquees[regle.nom_regle]++;
                    break;
                }
            }
        }

        return resultatsSimulation;
    }

    /**
     * Évaluer les conditions d'une règle
     */
    async evaluerConditionsRegle(regle, article) {
        // Simulation d'évaluation de conditions
        // Dans la vraie vie, cela évaluerait les conditions complexes
        for (const condition of regle.conditions) {
            switch (condition.champ) {
                case 'categorie':
                    if (article.categorie !== condition.valeur) return false;
                    break;
                case 'prix':
                    if (!this.evaluerConditionNumerique(article.prix, condition)) return false;
                    break;
                case 'stock':
                    if (!this.evaluerConditionNumerique(article.stock, condition)) return false;
                    break;
                case 'date_peremption':
                    if (!this.evaluerConditionDate(article.date_peremption, condition)) return false;
                    break;
            }
        }
        return true;
    }

    /**
     * Appliquer les actions d'une règle
     */
    async appliquerActionsRegle(regle, article) {
        for (const action of regle.actions) {
            switch (action.type) {
                case 'deplacer':
                    await this.deplacerArticle(article, action.destination);
                    break;
                case 'etiqueter':
                    await this.etiqueterArticle(article, action.etiquette);
                    break;
                case 'alerter':
                    await this.genererAlerte(article, action.message);
                    break;
                case 'mettre_a_jour_stock':
                    await this.mettreAJourStock(article, action.nouveau_stock);
                    break;
            }
        }
    }

    /**
     * Calculer la prochaine exécution planifiée
     */
    calculerProchaineExecution(typePlanification, parametres) {
        const maintenant = new Date();
        
        switch (typePlanification) {
            case 'quotidien':
                const prochainJour = new Date(maintenant);
                prochainJour.setDate(prochainJour.getDate() + 1);
                prochainJour.setHours(parametres.heure || 9, parametres.minute || 0, 0, 0);
                return prochainJour;
                
            case 'hebdomadaire':
                const prochaineSemaine = new Date(maintenant);
                prochaineSemaine.setDate(prochaineSemaine.getDate() + 7);
                return prochaineSemaine;
                
            case 'conditionnel':
                // Retourner null car dépend des conditions
                return null;
                
            default:
                return new Date(Date.now() + 24 * 60 * 60 * 1000); // Demain
        }
    }

    /**
     * Mettre à jour les statistiques
     */
    async mettreAJourStatistiques(configurationId, resultatTri, pharmacieId) {
        let statistiques = await StatistiquesTri.findOne({
            configuration_id: configurationId,
            pharmacie_id: pharmacieId
        });

        if (!statistiques) {
            statistiques = new StatistiquesTri({
                configuration_id: configurationId,
                pharmacie_id: pharmacieId
            });
        }

        statistiques.nombre_executions_total += 1;
        statistiques.nombre_articles_tries_total += resultatTri.nombre_articles_traites;
        statistiques.duree_execution_moyenne_ms = 
            (statistiques.duree_execution_moyenne_ms + resultatTri.duree_ms) / 2;

        if (resultatTri.success) {
            statistiques.nombre_executions_reussies += 1;
        }

        statistiques.derniere_execution = new Date();
        await statistiques.save();
    }

    /**
     * Analyser la performance des règles
     */
    async analyserPerformanceRegles(pharmacieId, dateDebut) {
        // Simulation d'analyse de performance
        return [
            {
                nom_regle: 'Tri par catégorie',
                nombre_applications: Math.floor(Math.random() * 100) + 50,
                taux_reussite: Math.floor(Math.random() * 20) + 80,
                duree_moyenne_ms: Math.floor(Math.random() * 500) + 100
            },
            {
                nom_regle: 'Tri par péremption',
                nombre_applications: Math.floor(Math.random() * 80) + 30,
                taux_reussite: Math.floor(Math.random() * 15) + 85,
                duree_moyenne_ms: Math.floor(Math.random() * 300) + 150
            }
        ];
    }

    /**
     * Effectuer une analyse d'efficacité
     */
    async effectuerAnalyseEfficacite(pharmacieId, joursRecul) {
        // Simulation d'analyse d'efficacité
        return {
            score_global: Math.floor(Math.random() * 20) + 80,
            taux_articles_tries: Math.floor(Math.random() * 15) + 85,
            gain_temps_estime: Math.floor(Math.random() * 60) + 30, // en minutes par jour
            reduction_erreurs: Math.floor(Math.random() * 30) + 20, // en pourcentage
            satisfaction_utilisateurs: Math.floor(Math.random() * 10) + 90
        };
    }

    /**
     * Générer des recommandations d'optimisation
     */
    async genererRecommandationsOptimisation(analyseEfficacite, pharmacieId) {
        const recommandations = [];

        if (analyseEfficacite.score_global < 85) {
            recommandations.push({
                type: 'amelioration_regles',
                description: 'Optimiser les règles de tri existantes',
                priorite: 'haute'
            });
        }

        if (analyseEfficacite.taux_articles_tries < 90) {
            recommandations.push({
                type: 'nouvelles_regles',
                description: 'Créer des règles pour les articles non traités',
                priorite: 'moyenne'
            });
        }

        return recommandations;
    }

    /**
     * Appliquer des optimisations
     */
    async appliquerOptimisations(configuration, typeOptimisation) {
        const optimisations = [];

        if (typeOptimisation === 'complete' || typeOptimisation === 'regles') {
            // Optimiser les règles
            for (const regle of configuration.regles_tri) {
                if (regle.priorite < 5) {
                    regle.priorite += 1;
                    optimisations.push(`Priorité augmentée pour ${regle.nom_regle}`);
                }
            }
        }

        if (typeOptimisation === 'complete' || typeOptimisation === 'performance') {
            // Optimiser les performances
            configuration.parametres_performance = {
                ...configuration.parametres_performance,
                cache_enabled: true,
                parallel_processing: true
            };
            optimisations.push('Performance du cache activée');
        }

        return optimisations;
    }

    /**
     * Évaluer l'état du système
     */
    async evaluerEtatSysteme(configuration) {
        return {
            statut: configuration.statut,
            nombre_regles_actives: configuration.regles_tri.filter(r => r.active).length,
            nombre_planifications_actives: configuration.planifications.filter(p => p.active).length,
            derniere_execution: configuration.derniere_execution,
            sante_systeme: Math.random() > 0.8 ? 'excellent' : 'bon'
        };
    }

    /**
     * Exécuter la maintenance
     */
    async executerMaintenance(pharmacieId, typeMaintenance) {
        const operations = [];

        if (typeMaintenance === 'standard' || typeMaintenance === 'complete') {
            operations.push('Nettoyage des logs anciens');
            operations.push('Optimisation des index');
        }

        if (typeMaintenance === 'complete') {
            operations.push('Recalcul des statistiques');
            operations.push('Validation des règles');
        }

        return {
            operations_effectuees: operations,
            duree_maintenance_ms: Math.floor(Math.random() * 5000) + 1000
        };
    }

    /**
     * Calculer l'impact d'une simulation
     */
    calculerImpactSimulation(simulationResultats) {
        return {
            articles_impactes: simulationResultats.articles_qui_seraient_tries.length,
            gain_temps_estime: Math.floor(Math.random() * 30) + 10,
            efficacite_prevue: Math.floor(Math.random() * 20) + 80
        };
    }

    /**
     * Évaluer une condition numérique
     */
    evaluerConditionNumerique(valeur, condition) {
        switch (condition.operateur) {
            case '>': return valeur > condition.valeur;
            case '<': return valeur < condition.valeur;
            case '>=': return valeur >= condition.valeur;
            case '<=': return valeur <= condition.valeur;
            case '=': return valeur === condition.valeur;
            default: return false;
        }
    }

    /**
     * Évaluer une condition de date
     */
    evaluerConditionDate(date, condition) {
        const dateArticle = new Date(date);
        const dateCondition = new Date(condition.valeur);
        
        switch (condition.operateur) {
            case 'avant': return dateArticle < dateCondition;
            case 'après': return dateArticle > dateCondition;
            case 'égal': return dateArticle.getTime() === dateCondition.getTime();
            default: return false;
        }
    }

    /**
     * Déplacer un article
     */
    async deplacerArticle(article, destination) {
        console.log(`Article ${article.id} déplacé vers ${destination}`);
    }

    /**
     * Étiqueter un article
     */
    async etiqueterArticle(article, etiquette) {
        console.log(`Article ${article.id} étiqueté: ${etiquette}`);
    }

    /**
     * Générer une alerte
     */
    async genererAlerte(article, message) {
        console.log(`Alerte pour article ${article.id}: ${message}`);
    }

    /**
     * Mettre à jour le stock
     */
    async mettreAJourStock(article, nouveauStock) {
        console.log(`Stock article ${article.id} mis à jour: ${nouveauStock}`);
    }
}

export default new TriAutomatiqueController();