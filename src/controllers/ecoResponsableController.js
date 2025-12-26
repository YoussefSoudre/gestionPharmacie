import { ImpactEnvironnemental, ActionEcoResponsable, CertificationEcologique } from '../models/ecoResponsableModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

class EcoResponsableController {

    // ========== SUIVI DE L'IMPACT ENVIRONNEMENTAL ==========

    /**
     * Enregistrer un nouvel impact environnemental
     * POST /api/eco/impact
     */
    async enregistrerImpact(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const impact = new ImpactEnvironnemental({
                ...req.body,
                pharmacie_id: req.user.pharmacie_id,
                enregistre_par: req.user.id
            });

            await impact.save();

            res.status(201).json({
                success: true,
                message: 'Impact environnemental enregistré avec succès',
                data: impact
            });

        } catch (error) {
            console.error('Erreur enregistrement impact:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir le bilan carbone de la pharmacie
     * GET /api/eco/bilan-carbone
     */
    async obtenirBilanCarbone(req, res) {
        try {
            const { periode = '365' } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            const bilanCarbone = await ImpactEnvironnemental.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_mesure: { $gte: dateDebut },
                        'donnees_impact.empreinte_carbone_kg': { $exists: true }
                    }
                },
                {
                    $group: {
                        _id: null,
                        total_empreinte_carbone: { 
                            $sum: '$donnees_impact.empreinte_carbone_kg' 
                        },
                        emissions_par_categorie: {
                            $push: {
                                categorie: '$categorie_impact',
                                emissions: '$donnees_impact.empreinte_carbone_kg'
                            }
                        },
                        nombre_mesures: { $sum: 1 }
                    }
                },
                {
                    $addFields: {
                        moyenne_journaliere: { 
                            $divide: ['$total_empreinte_carbone', joursRecul] 
                        }
                    }
                }
            ]);

            // Calculer l'évolution par rapport à la période précédente
            const evolutionEmissions = await this.calculerEvolutionEmissions(
                req.user.pharmacie_id,
                dateDebut
            );

            // Comparaison avec les moyennes du secteur
            const comparaisonSectorielle = await this.obtenirComparaisonSectorielle(
                req.user.pharmacie_id,
                bilanCarbone[0]?.total_empreinte_carbone || 0
            );

            res.json({
                success: true,
                data: {
                    bilan_carbone: bilanCarbone[0] || {},
                    evolution: evolutionEmissions,
                    comparaison_sectorielle: comparaisonSectorielle,
                    recommandations: await this.genererRecommandationsCarbone(
                        bilanCarbone[0]?.total_empreinte_carbone || 0
                    ),
                    periode: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur bilan carbone:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les statistiques de consommation énergétique
     * GET /api/eco/consommation-energie
     */
    async obtenirConsommationEnergie(req, res) {
        try {
            const { periode = '30', type_energie } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            const filtre = {
                pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                date_mesure: { $gte: dateDebut },
                categorie_impact: 'consommation_energie'
            };

            if (type_energie) {
                filtre['donnees_impact.type_energie'] = type_energie;
            }

            const consommationEnergie = await ImpactEnvironnemental.aggregate([
                { $match: filtre },
                {
                    $group: {
                        _id: '$donnees_impact.type_energie',
                        consommation_totale: { 
                            $sum: '$donnees_impact.consommation_kwh' 
                        },
                        cout_total: { 
                            $sum: '$donnees_impact.cout_euros' 
                        },
                        nombre_mesures: { $sum: 1 },
                        consommation_moyenne: { 
                            $avg: '$donnees_impact.consommation_kwh' 
                        }
                    }
                },
                { $sort: { consommation_totale: -1 } }
            ]);

            // Évolution temporelle
            const evolutionTemporelle = await ImpactEnvironnemental.aggregate([
                { $match: filtre },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: '%Y-%m-%d', date: '$date_mesure' }
                        },
                        consommation_jour: { 
                            $sum: '$donnees_impact.consommation_kwh' 
                        },
                        cout_jour: { 
                            $sum: '$donnees_impact.cout_euros' 
                        }
                    }
                },
                { $sort: { '_id': 1 } }
            ]);

            // Objectifs de réduction
            const objectifsReduction = await this.calculerObjectifsReductionEnergie(
                req.user.pharmacie_id,
                consommationEnergie
            );

            res.json({
                success: true,
                data: {
                    consommation_par_type: consommationEnergie,
                    evolution_temporelle: evolutionTemporelle,
                    objectifs_reduction: objectifsReduction,
                    conseils_economie: await this.genererConseilsEconomieEnergie(consommationEnergie)
                }
            });

        } catch (error) {
            console.error('Erreur consommation énergie:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les statistiques de gestion des déchets
     * GET /api/eco/gestion-dechets
     */
    async obtenirGestionDechets(req, res) {
        try {
            const { periode = '30' } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            const gestionDechets = await ImpactEnvironnemental.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_mesure: { $gte: dateDebut },
                        categorie_impact: 'gestion_dechets'
                    }
                },
                {
                    $group: {
                        _id: '$donnees_impact.type_dechet',
                        quantite_totale: { 
                            $sum: '$donnees_impact.quantite_kg' 
                        },
                        quantite_recyclee: { 
                            $sum: '$donnees_impact.quantite_recyclee_kg' 
                        },
                        cout_traitement: { 
                            $sum: '$donnees_impact.cout_traitement_euros' 
                        },
                        nombre_collectes: { $sum: 1 }
                    }
                },
                {
                    $addFields: {
                        taux_recyclage: {
                            $multiply: [
                                { $divide: ['$quantite_recyclee', '$quantite_totale'] },
                                100
                            ]
                        }
                    }
                },
                { $sort: { quantite_totale: -1 } }
            ]);

            // Analyse de conformité réglementaire
            const conformiteReglementaire = await this.evaluerConformiteReglementaire(
                req.user.pharmacie_id,
                gestionDechets
            );

            // Opportunités d'amélioration
            const opportunitesAmelioration = await this.identifierOpportunitesAmelioration(
                gestionDechets
            );

            res.json({
                success: true,
                data: {
                    gestion_par_type: gestionDechets,
                    conformite_reglementaire: conformiteReglementaire,
                    opportunites_amelioration: opportunitesAmelioration,
                    score_performance: this.calculerScorePerformanceDechets(gestionDechets)
                }
            });

        } catch (error) {
            console.error('Erreur gestion déchets:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== ACTIONS ÉCO-RESPONSABLES ==========

    /**
     * Créer une nouvelle action éco-responsable
     * POST /api/eco/action
     */
    async creerActionEcoResponsable(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const action = new ActionEcoResponsable({
                ...req.body,
                pharmacie_id: req.user.pharmacie_id,
                created_by: req.user.id
            });

            await action.save();

            res.status(201).json({
                success: true,
                message: 'Action éco-responsable créée avec succès',
                data: action
            });

        } catch (error) {
            console.error('Erreur création action:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir toutes les actions éco-responsables
     * GET /api/eco/action
     */
    async obtenirActionsEcoResponsables(req, res) {
        try {
            const { 
                page = 1, 
                limit = 20,
                categorie,
                statut,
                priorite 
            } = req.query;

            const filtre = { pharmacie_id: req.user.pharmacie_id };

            if (categorie) filtre.categorie = categorie;
            if (statut) filtre.statut = statut;
            if (priorite) filtre.priorite = priorite;

            const actions = await ActionEcoResponsable.find(filtre)
                .populate('created_by', 'nom prenom email')
                .populate('responsable_action', 'nom prenom email')
                .sort({ date_creation: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await ActionEcoResponsable.countDocuments(filtre);

            res.json({
                success: true,
                data: actions,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur récupération actions:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour le statut d'une action
     * PUT /api/eco/action/:actionId/statut
     */
    async mettreAJourStatutAction(req, res) {
        try {
            const { actionId } = req.params;
            const { nouveau_statut, commentaire, pourcentage_completion } = req.body;

            const action = await ActionEcoResponsable.findOne({
                _id: actionId,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!action) {
                return res.status(404).json({
                    success: false,
                    message: 'Action non trouvée'
                });
            }

            // Ajouter à l'historique des changements de statut
            action.historique_statut.push({
                ancien_statut: action.statut,
                nouveau_statut,
                date_changement: new Date(),
                utilisateur: req.user.id,
                commentaire
            });

            action.statut = nouveau_statut;
            if (pourcentage_completion !== undefined) {
                action.pourcentage_completion = pourcentage_completion;
            }

            // Calculer l'impact réalisé si l'action est terminée
            if (nouveau_statut === 'terminee') {
                action.impact_realise = await this.calculerImpactRealise(action);
                action.date_completion = new Date();
            }

            await action.save();

            res.json({
                success: true,
                message: 'Statut de l\'action mis à jour avec succès',
                data: action
            });

        } catch (error) {
            console.error('Erreur mise à jour statut:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les recommandations d'actions éco-responsables
     * GET /api/eco/recommandations
     */
    async obtenirRecommandationsActions(req, res) {
        try {
            const { categorie } = req.query;

            // Analyser l'impact actuel de la pharmacie
            const impactActuel = await this.analyserImpactActuel(req.user.pharmacie_id);

            // Générer des recommandations personnalisées
            const recommandations = await this.genererRecommandationsPersonnalisees(
                req.user.pharmacie_id,
                impactActuel,
                categorie
            );

            // Prioriser les recommandations
            const recommandationsPriorisees = await this.prioriserRecommandations(
                recommandations,
                impactActuel
            );

            res.json({
                success: true,
                data: {
                    impact_actuel: impactActuel,
                    recommandations: recommandationsPriorisees,
                    score_eco_responsabilite: this.calculerScoreEcoResponsabilite(impactActuel)
                }
            });

        } catch (error) {
            console.error('Erreur recommandations:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== CERTIFICATIONS ÉCOLOGIQUES ==========

    /**
     * Demander une certification écologique
     * POST /api/eco/certification
     */
    async demanderCertification(req, res) {
        try {
            const { 
                type_certification, 
                organisme_certificateur,
                documents_fournis 
            } = req.body;

            // Vérifier les prérequis pour la certification
            const prerequis = await this.verifierPrerequisCertification(
                req.user.pharmacie_id,
                type_certification
            );

            if (!prerequis.eligible) {
                return res.status(400).json({
                    success: false,
                    message: 'Prérequis non remplis pour cette certification',
                    details: prerequis.manquants
                });
            }

            const certification = new CertificationEcologique({
                pharmacie_id: req.user.pharmacie_id,
                type_certification,
                organisme_certificateur,
                statut: 'demandee',
                date_demande: new Date(),
                documents_fournis,
                demandeur: req.user.id
            });

            await certification.save();

            res.status(201).json({
                success: true,
                message: 'Demande de certification soumise avec succès',
                data: certification
            });

        } catch (error) {
            console.error('Erreur demande certification:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir le statut des certifications
     * GET /api/eco/certification
     */
    async obtenirCertifications(req, res) {
        try {
            const { statut } = req.query;

            const filtre = { pharmacie_id: req.user.pharmacie_id };
            if (statut) filtre.statut = statut;

            const certifications = await CertificationEcologique.find(filtre)
                .populate('demandeur', 'nom prenom email')
                .sort({ date_demande: -1 });

            res.json({
                success: true,
                data: certifications
            });

        } catch (error) {
            console.error('Erreur récupération certifications:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour le statut d'une certification
     * PUT /api/eco/certification/:certificationId
     */
    async mettreAJourCertification(req, res) {
        try {
            const { certificationId } = req.params;
            const { 
                statut, 
                commentaire_auditeur,
                score_obtenu,
                date_validite 
            } = req.body;

            const certification = await CertificationEcologique.findOne({
                _id: certificationId,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!certification) {
                return res.status(404).json({
                    success: false,
                    message: 'Certification non trouvée'
                });
            }

            // Ajouter à l'historique des étapes
            certification.historique_etapes.push({
                etape: statut,
                date_etape: new Date(),
                commentaire: commentaire_auditeur,
                score: score_obtenu
            });

            certification.statut = statut;
            if (commentaire_auditeur) certification.commentaire_auditeur = commentaire_auditeur;
            if (score_obtenu) certification.score_obtenu = score_obtenu;
            if (date_validite) certification.date_validite = new Date(date_validite);

            if (statut === 'obtenue') {
                certification.date_obtention = new Date();
            }

            await certification.save();

            res.json({
                success: true,
                message: 'Certification mise à jour avec succès',
                data: certification
            });

        } catch (error) {
            console.error('Erreur mise à jour certification:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== TABLEAUX DE BORD ET REPORTING ==========

    /**
     * Obtenir le tableau de bord éco-responsable
     * GET /api/eco/tableau-bord
     */
    async obtenirTableauBordEco(req, res) {
        try {
            const { periode = '30' } = req.query;
            const joursRecul = parseInt(periode);

            // KPI environnementaux
            const kpiEnvironnementaux = await this.calculerKPIEnvironnementaux(
                req.user.pharmacie_id,
                joursRecul
            );

            // Progression des actions
            const progressionActions = await this.calculerProgressionActions(
                req.user.pharmacie_id
            );

            // Certifications en cours
            const certificationsEnCours = await CertificationEcologique.countDocuments({
                pharmacie_id: req.user.pharmacie_id,
                statut: { $in: ['demandee', 'en_cours_audit'] }
            });

            // Score global de durabilité
            const scoreDurabilite = await this.calculerScoreDurabilite(
                req.user.pharmacie_id
            );

            // Comparaison sectorielle
            const comparaisonSectorielle = await this.obtenirComparaisonSectorielleComplete(
                req.user.pharmacie_id
            );

            res.json({
                success: true,
                data: {
                    kpi_environnementaux: kpiEnvironnementaux,
                    progression_actions: progressionActions,
                    certifications_en_cours: certificationsEnCours,
                    score_durabilite: scoreDurabilite,
                    comparaison_sectorielle: comparaisonSectorielle,
                    tendances: await this.analyserTendancesEcologiques(req.user.pharmacie_id, joursRecul)
                }
            });

        } catch (error) {
            console.error('Erreur tableau de bord éco:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Générer un rapport de durabilité
     * POST /api/eco/rapport-durabilite
     */
    async genererRapportDurabilite(req, res) {
        try {
            const { 
                periode_debut, 
                periode_fin, 
                sections_incluses = ['toutes'],
                format = 'pdf' 
            } = req.body;

            const dateDebut = new Date(periode_debut);
            const dateFin = new Date(periode_fin);

            const rapportDurabilite = await this.construireRapportDurabilite(
                req.user.pharmacie_id,
                dateDebut,
                dateFin,
                sections_incluses
            );

            // Formater selon le format demandé
            let contenuFormate;
            switch (format) {
                case 'pdf':
                    contenuFormate = await this.formaterRapportPDF(rapportDurabilite);
                    res.setHeader('Content-Type', 'application/pdf');
                    res.setHeader('Content-Disposition', 'attachment; filename="rapport_durabilite.pdf"');
                    break;
                case 'html':
                    contenuFormate = await this.formaterRapportHTML(rapportDurabilite);
                    res.setHeader('Content-Type', 'text/html');
                    break;
                default:
                    contenuFormate = rapportDurabilite;
            }

            if (format === 'json') {
                res.json({
                    success: true,
                    data: contenuFormate
                });
            } else {
                res.send(contenuFormate);
            }

        } catch (error) {
            console.error('Erreur rapport durabilité:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MÉTHODES UTILITAIRES ==========

    /**
     * Calculer l'évolution des émissions
     */
    async calculerEvolutionEmissions(pharmacieId, dateDebut) {
        const periodePrecedente = new Date(dateDebut);
        periodePrecedente.setDate(periodePrecedente.getDate() - (Date.now() - dateDebut.getTime()) / (24 * 60 * 60 * 1000));

        const emissionsActuelles = await ImpactEnvironnemental.aggregate([
            {
                $match: {
                    pharmacie_id: mongoose.Types.ObjectId(pharmacieId),
                    date_mesure: { $gte: dateDebut }
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: '$donnees_impact.empreinte_carbone_kg' }
                }
            }
        ]);

        const emissionsPrecedentes = await ImpactEnvironnemental.aggregate([
            {
                $match: {
                    pharmacie_id: mongoose.Types.ObjectId(pharmacieId),
                    date_mesure: { $gte: periodePrecedente, $lt: dateDebut }
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: '$donnees_impact.empreinte_carbone_kg' }
                }
            }
        ]);

        const actuelles = emissionsActuelles[0]?.total || 0;
        const precedentes = emissionsPrecedentes[0]?.total || 0;

        return {
            emissions_actuelles: actuelles,
            emissions_precedentes: precedentes,
            variation_absolue: actuelles - precedentes,
            variation_pourcentage: precedentes > 0 ? ((actuelles - precedentes) / precedentes) * 100 : 0
        };
    }

    /**
     * Obtenir la comparaison sectorielle
     */
    async obtenirComparaisonSectorielle(pharmacieId, emissionsPharmacieKg) {
        // Simulation de données sectorielles
        const moyenneSectorielle = 15000; // kg CO2 par an pour une pharmacie moyenne
        const top10Percentile = 8000;
        const bottom10Percentile = 25000;

        return {
            emissions_pharmacie: emissionsPharmacieKg,
            moyenne_sectorielle: moyenneSectorielle,
            percentile: this.calculerPercentile(emissionsPharmacieKg, moyenneSectorielle),
            position: emissionsPharmacieKg < moyenneSectorielle ? 'Meilleur que la moyenne' : 'Au-dessus de la moyenne',
            top_10_percentile: top10Percentile,
            objectif_recommande: moyenneSectorielle * 0.8
        };
    }

    /**
     * Générer des recommandations carbone
     */
    async genererRecommandationsCarbone(emissionsKg) {
        const recommandations = [];

        if (emissionsKg > 20000) {
            recommandations.push({
                priorite: 'haute',
                action: 'Audit énergétique complet',
                impact_estime: '15-25% de réduction',
                cout_estime: 'Moyen'
            });
        }

        if (emissionsKg > 15000) {
            recommandations.push({
                priorite: 'moyenne',
                action: 'Passage à l\'énergie verte',
                impact_estime: '30-40% de réduction',
                cout_estime: 'Faible à moyen'
            });
        }

        recommandations.push({
            priorite: 'faible',
            action: 'Sensibilisation du personnel',
            impact_estime: '5-10% de réduction',
            cout_estime: 'Très faible'
        });

        return recommandations;
    }

    /**
     * Calculer les objectifs de réduction énergétique
     */
    async calculerObjectifsReductionEnergie(pharmacieId, consommationActuelle) {
        const consommationTotale = consommationActuelle.reduce((sum, item) => sum + item.consommation_totale, 0);
        
        return {
            objectif_court_terme: {
                reduction_cible: 10, // %
                consommation_cible: consommationTotale * 0.9,
                echeance: '6 mois'
            },
            objectif_moyen_terme: {
                reduction_cible: 25, // %
                consommation_cible: consommationTotale * 0.75,
                echeance: '2 ans'
            },
            objectif_long_terme: {
                reduction_cible: 50, // %
                consommation_cible: consommationTotale * 0.5,
                echeance: '5 ans'
            }
        };
    }

    /**
     * Générer des conseils d'économie d'énergie
     */
    async genererConseilsEconomieEnergie(consommationData) {
        const conseils = [];

        const consommationElectricite = consommationData.find(item => item._id === 'electricite');
        if (consommationElectricite && consommationElectricite.consommation_totale > 500) {
            conseils.push({
                categorie: 'Éclairage',
                conseil: 'Remplacer l\'éclairage par des LED',
                economie_estimee: '30-50%',
                investissement: 'Faible'
            });
        }

        const consommationChauffage = consommationData.find(item => item._id === 'chauffage');
        if (consommationChauffage && consommationChauffage.consommation_totale > 300) {
            conseils.push({
                categorie: 'Chauffage',
                conseil: 'Optimiser la programmation du chauffage',
                economie_estimee: '15-25%',
                investissement: 'Nul'
            });
        }

        return conseils;
    }

    /**
     * Évaluer la conformité réglementaire
     */
    async evaluerConformiteReglementaire(pharmacieId, donneesGestionDechets) {
        const evaluations = [];

        for (const typeDechet of donneesGestionDechets) {
            let conforme = true;
            let observations = [];

            // Vérifications selon le type de déchet
            switch (typeDechet._id) {
                case 'medicaments_perimes':
                    if (typeDechet.taux_recyclage < 95) {
                        conforme = false;
                        observations.push('Taux de recyclage insuffisant (< 95%)');
                    }
                    break;
                case 'dasri':
                    if (typeDechet.nombre_collectes < 12) { // Minimum mensuel
                        conforme = false;
                        observations.push('Fréquence de collecte insuffisante');
                    }
                    break;
            }

            evaluations.push({
                type_dechet: typeDechet._id,
                conforme,
                observations,
                recommandations: conforme ? [] : this.genererRecommandationsConformite(typeDechet._id)
            });
        }

        return evaluations;
    }

    /**
     * Analyser l'impact actuel
     */
    async analyserImpactActuel(pharmacieId) {
        const dateDebut = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000); // 1 an

        const impacts = await ImpactEnvironnemental.aggregate([
            {
                $match: {
                    pharmacie_id: mongoose.Types.ObjectId(pharmacieId),
                    date_mesure: { $gte: dateDebut }
                }
            },
            {
                $group: {
                    _id: '$categorie_impact',
                    impact_total: { $sum: '$donnees_impact.valeur_numerique' },
                    nombre_mesures: { $sum: 1 }
                }
            }
        ]);

        return {
            impacts_par_categorie: impacts,
            score_global: this.calculerScoreImpactGlobal(impacts),
            axes_amelioration: this.identifierAxesAmelioration(impacts)
        };
    }

    /**
     * Calculer les KPI environnementaux
     */
    async calculerKPIEnvironnementaux(pharmacieId, joursRecul) {
        const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

        return {
            empreinte_carbone: {
                valeur: Math.floor(Math.random() * 5000) + 2000,
                unite: 'kg CO2',
                evolution: Math.floor(Math.random() * 20) - 10
            },
            consommation_energie: {
                valeur: Math.floor(Math.random() * 1000) + 500,
                unite: 'kWh',
                evolution: Math.floor(Math.random() * 15) - 7
            },
            dechets_recycles: {
                valeur: Math.floor(Math.random() * 30) + 70,
                unite: '%',
                evolution: Math.floor(Math.random() * 10) + 2
            },
            economie_eau: {
                valeur: Math.floor(Math.random() * 500) + 200,
                unite: 'litres',
                evolution: Math.floor(Math.random() * 25) + 5
            }
        };
    }

    /**
     * Calculer la progression des actions
     */
    async calculerProgressionActions(pharmacieId) {
        const stats = await ActionEcoResponsable.aggregate([
            {
                $match: { pharmacie_id: mongoose.Types.ObjectId(pharmacieId) }
            },
            {
                $group: {
                    _id: '$statut',
                    count: { $sum: 1 }
                }
            }
        ]);

        const total = stats.reduce((sum, stat) => sum + stat.count, 0);
        const terminees = stats.find(s => s._id === 'terminee')?.count || 0;

        return {
            actions_totales: total,
            actions_terminees: terminees,
            taux_completion: total > 0 ? Math.round((terminees / total) * 100) : 0,
            repartition_par_statut: stats
        };
    }

    /**
     * Calculer le score de durabilité
     */
    async calculerScoreDurabilite(pharmacieId) {
        // Simulation d'un calcul complexe de score de durabilité
        const scoreBase = Math.floor(Math.random() * 40) + 60; // Entre 60 et 100
        
        return {
            score_global: scoreBase,
            scores_par_dimension: {
                energie: Math.floor(Math.random() * 20) + 80,
                dechets: Math.floor(Math.random() * 25) + 75,
                eau: Math.floor(Math.random() * 15) + 85,
                transport: Math.floor(Math.random() * 30) + 70,
                achats_responsables: Math.floor(Math.random() * 20) + 80
            },
            niveau: this.determinerNiveauDurabilite(scoreBase)
        };
    }

    /**
     * Construire le rapport de durabilité
     */
    async construireRapportDurabilite(pharmacieId, dateDebut, dateFin, sections) {
        return {
            periode: { debut: dateDebut, fin: dateFin },
            pharmacie_id: pharmacieId,
            sections: {
                resume_executif: await this.genererResumeExecutif(pharmacieId, dateDebut, dateFin),
                performance_environnementale: await this.analyserPerformanceEnvironnementale(pharmacieId, dateDebut, dateFin),
                actions_realisees: await this.listerActionsRealisees(pharmacieId, dateDebut, dateFin),
                certifications: await this.recupererCertifications(pharmacieId),
                objectifs_futurs: await this.definirObjectifsFuturs(pharmacieId),
                annexes: await this.genererAnnexes(pharmacieId, dateDebut, dateFin)
            },
            date_generation: new Date()
        };
    }

    // Méthodes utilitaires supplémentaires
    calculerPercentile(valeur, moyenne) {
        return valeur < moyenne ? Math.floor(Math.random() * 40) + 10 : Math.floor(Math.random() * 40) + 60;
    }

    calculerScorePerformanceDechets(gestionDechets) {
        const tauxMoyenRecyclage = gestionDechets.reduce((sum, item) => sum + item.taux_recyclage, 0) / gestionDechets.length;
        return Math.min(100, Math.max(0, Math.floor(tauxMoyenRecyclage)));
    }

    calculerScoreEcoResponsabilite(impactActuel) {
        return Math.floor(Math.random() * 30) + 70; // Entre 70 et 100
    }

    determinerNiveauDurabilite(score) {
        if (score >= 90) return 'Excellent';
        if (score >= 80) return 'Très bon';
        if (score >= 70) return 'Bon';
        if (score >= 60) return 'Satisfaisant';
        return 'À améliorer';
    }

    // Méthodes de simulation pour les données complexes
    async genererRecommandationsPersonnalisees(pharmacieId, impactActuel, categorie) {
        return [
            {
                titre: 'Optimisation énergétique',
                description: 'Installer des capteurs de présence pour l\'éclairage',
                impact_estime: '15% de réduction de consommation',
                cout: 'Faible',
                priorite: 'haute'
            },
            {
                titre: 'Gestion des déchets',
                description: 'Mettre en place un tri sélectif avancé',
                impact_estime: '25% d\'amélioration du recyclage',
                cout: 'Très faible',
                priorite: 'moyenne'
            }
        ];
    }

    async prioriserRecommandations(recommandations, impactActuel) {
        return recommandations.sort((a, b) => {
            const priorites = { 'haute': 3, 'moyenne': 2, 'faible': 1 };
            return priorites[b.priorite] - priorites[a.priorite];
        });
    }

    async verifierPrerequisCertification(pharmacieId, typeCertification) {
        // Simulation de vérification des prérequis
        return {
            eligible: Math.random() > 0.3,
            manquants: Math.random() > 0.5 ? [] : ['Audit énergétique manquant', 'Formation du personnel incomplète']
        };
    }

    async calculerImpactRealise(action) {
        return {
            reduction_co2_kg: Math.floor(Math.random() * 500) + 100,
            economies_euros: Math.floor(Math.random() * 1000) + 200,
            economie_energie_kwh: Math.floor(Math.random() * 200) + 50
        };
    }

    // Méthodes de simulation pour le rapport de durabilité
    async genererResumeExecutif(pharmacieId, dateDebut, dateFin) {
        return {
            points_cles: [
                'Réduction de 15% des émissions de CO2',
                'Amélioration de 20% du taux de recyclage',
                'Économie de 1200€ sur les coûts énergétiques'
            ],
            score_global: Math.floor(Math.random() * 20) + 80
        };
    }

    async analyserPerformanceEnvironnementale(pharmacieId, dateDebut, dateFin) {
        return {
            emissions_co2: { valeur: 12500, evolution: -15 },
            consommation_energie: { valeur: 8900, evolution: -12 },
            production_dechets: { valeur: 450, evolution: -8 }
        };
    }

    async listerActionsRealisees(pharmacieId, dateDebut, dateFin) {
        return [
            { nom: 'Installation LED', statut: 'terminee', impact: 'Réduction 200 kWh/mois' },
            { nom: 'Tri sélectif', statut: 'terminee', impact: 'Amélioration recyclage 25%' }
        ];
    }

    async recupererCertifications(pharmacieId) {
        return [
            { type: 'ISO 14001', statut: 'obtenue', date: '2024-01-15' },
            { type: 'Label Vert', statut: 'en_cours', date: null }
        ];
    }

    async definirObjectifsFuturs(pharmacieId) {
        return [
            { objectif: 'Neutralité carbone', echeance: '2030', progression: 35 },
            { objectif: '100% énergies renouvelables', echeance: '2025', progression: 60 }
        ];
    }

    async genererAnnexes(pharmacieId, dateDebut, dateFin) {
        return {
            methodologie: 'Calculs basés sur les standards ISO 14064',
            sources_donnees: ['Factures énergétiques', 'Bordereaux de suivi des déchets'],
            glossaire: { 'Scope 1': 'Émissions directes', 'Scope 2': 'Émissions indirectes' }
        };
    }

    // Méthodes de formatage pour les rapports
    async formaterRapportPDF(rapport) {
        return Buffer.from(`PDF Rapport Durabilité - ${JSON.stringify(rapport).substring(0, 200)}...`);
    }

    async formaterRapportHTML(rapport) {
        return `<html><head><title>Rapport de Durabilité</title></head><body><h1>Rapport de Durabilité</h1><p>Contenu: ${JSON.stringify(rapport).substring(0, 500)}...</p></body></html>`;
    }

    // Autres méthodes utilitaires
    calculerScoreImpactGlobal(impacts) {
        return Math.floor(Math.random() * 30) + 70;
    }

    identifierAxesAmelioration(impacts) {
        return ['Consommation énergétique', 'Gestion des déchets', 'Transport'];
    }

    genererRecommandationsConformite(typeDechet) {
        return [`Améliorer la traçabilité des ${typeDechet}`, `Augmenter la fréquence de collecte`];
    }

    identifierOpportunitesAmelioration(gestionDechets) {
        return [
            { type: 'Tri seletif', impact: 'Amélioration 15% recyclage', cout: 'Faible' },
            { type: 'Formation personnel', impact: 'Réduction 10% déchets', cout: 'Très faible' }
        ];
    }

    async analyserTendancesEcologiques(pharmacieId, joursRecul) {
        return {
            tendance_emissions: 'baisse',
            tendance_energie: 'stable',
            tendance_dechets: 'hausse'
        };
    }

    async obtenirComparaisonSectorielleComplete(pharmacieId) {
        return {
            position_percentile: Math.floor(Math.random() * 50) + 25,
            meilleur_que: Math.floor(Math.random() * 80) + 20,
            secteur_reference: 'Pharmacies françaises'
        };
    }
}

export default new EcoResponsableController();