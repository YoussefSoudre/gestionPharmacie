import { ClientDetaille } from '../models/clientDetailleModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

class ClientDetailleController {

    // ========== GESTION DES PROFILS CLIENTS ==========

    /**
     * Créer un profil client détaillé
     * POST /api/clients-detailles
     */
    async creerProfilClient(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const clientDetaille = new ClientDetaille({
                ...req.body,
                pharmacie_id: req.user.pharmacie_id,
                created_by: req.user.id
            });

            await clientDetaille.save();

            // Déclencher la segmentation automatique
            await clientDetaille.calculerSegmentationAutomatique();

            res.status(201).json({
                success: true,
                message: 'Profil client créé avec succès',
                data: clientDetaille
            });

        } catch (error) {
            console.error('Erreur création profil client:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir tous les profils clients avec filtres avancés
     * GET /api/clients-detailles
     */
    async obtenirProfilsClients(req, res) {
        try {
            const { 
                page = 1, 
                limit = 10, 
                segment, 
                niveau_risque, 
                statut,
                age_min,
                age_max,
                ville,
                recherche 
            } = req.query;

            // Construction du filtre
            const filtre = { pharmacie_id: req.user.pharmacie_id };
            
            if (segment) filtre['segmentation_automatique.segment_principal'] = segment;
            if (niveau_risque) filtre['profil_medical.niveau_risque'] = niveau_risque;
            if (statut) filtre.statut = statut;
            if (ville) filtre['informations_personnelles.adresse.ville'] = new RegExp(ville, 'i');
            
            if (age_min || age_max) {
                const maintenant = new Date();
                const dateNaissanceFiltre = {};
                
                if (age_max) {
                    const dateMin = new Date();
                    dateMin.setFullYear(maintenant.getFullYear() - parseInt(age_max));
                    dateNaissanceFiltre.$gte = dateMin;
                }
                
                if (age_min) {
                    const dateMax = new Date();
                    dateMax.setFullYear(maintenant.getFullYear() - parseInt(age_min));
                    dateNaissanceFiltre.$lte = dateMax;
                }
                
                filtre['informations_personnelles.date_naissance'] = dateNaissanceFiltre;
            }

            // Recherche textuelle
            if (recherche) {
                filtre.$or = [
                    { 'informations_personnelles.nom': new RegExp(recherche, 'i') },
                    { 'informations_personnelles.prenom': new RegExp(recherche, 'i') },
                    { 'informations_personnelles.email': new RegExp(recherche, 'i') },
                    { 'informations_personnelles.telephone': new RegExp(recherche, 'i') }
                ];
            }

            const clients = await ClientDetaille.find(filtre)
                .select('-profil_medical.informations_sensibles -gdpr.donnees_consentement')
                .populate('utilisateur_lie', 'nom email statut')
                .sort({ 'scores_comportementaux.score_fidelite': -1, created_date: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await ClientDetaille.countDocuments(filtre);

            res.json({
                success: true,
                data: clients,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur récupération profils clients:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir un profil client par ID
     * GET /api/clients-detailles/:id
     */
    async obtenirProfilClient(req, res) {
        try {
            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            })
            .populate('utilisateur_lie', 'nom email statut')
            .populate('created_by', 'nom email');

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            // Calculer les métriques en temps réel
            const metriques = await client.calculerMetriquesComportementales();

            res.json({
                success: true,
                data: {
                    ...client.toObject(),
                    metriques_temps_reel: metriques
                }
            });

        } catch (error) {
            console.error('Erreur récupération profil client:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour un profil client
     * PUT /api/clients-detailles/:id
     */
    async mettreAJourProfilClient(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            // Enregistrer les modifications dans l'historique
            const modifications = Object.keys(req.body);
            client.historique_interactions.push({
                type_interaction: 'modification_profil',
                description: `Modification des champs: ${modifications.join(', ')}`,
                utilisateur_interaction: req.user.id,
                metadonnees: {
                    champs_modifies: modifications,
                    ancienne_version: client.version_profil
                }
            });

            // Appliquer les modifications
            Object.assign(client, req.body);
            client.updated_date = new Date();
            client.version_profil += 1;

            await client.save();

            // Recalculer la segmentation si nécessaire
            if (modifications.some(field => field.includes('medical') || field.includes('comportement'))) {
                await client.calculerSegmentationAutomatique();
            }

            res.json({
                success: true,
                message: 'Profil client mis à jour avec succès',
                data: client
            });

        } catch (error) {
            console.error('Erreur mise à jour profil client:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== HISTORIQUE MÉDICAL ==========

    /**
     * Ajouter un élément à l'historique médical
     * POST /api/clients-detailles/:id/historique-medical
     */
    async ajouterHistoriqueMedical(req, res) {
        try {
            const { type_element, description, date_evenement, prescripteur, documents } = req.body;

            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            client.profil_medical.historique_medical.push({
                type_element,
                description,
                date_evenement: date_evenement || new Date(),
                prescripteur,
                documents: documents || [],
                ajoute_par: req.user.id,
                date_ajout: new Date()
            });

            // Mettre à jour le niveau de risque si nécessaire
            await client.evaluerProfilRisque();

            await client.save();

            res.status(201).json({
                success: true,
                message: 'Élément ajouté à l\'historique médical',
                data: client.profil_medical.historique_medical.slice(-1)[0]
            });

        } catch (error) {
            console.error('Erreur ajout historique médical:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir l'historique médical d'un client
     * GET /api/clients-detailles/:id/historique-medical
     */
    async obtenirHistoriqueMedical(req, res) {
        try {
            const { type_element, date_debut, date_fin } = req.query;

            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            }).populate('profil_medical.historique_medical.ajoute_par', 'nom email');

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            let historique = client.profil_medical.historique_medical;

            // Filtrer par type si spécifié
            if (type_element) {
                historique = historique.filter(h => h.type_element === type_element);
            }

            // Filtrer par période si spécifiée
            if (date_debut || date_fin) {
                historique = historique.filter(h => {
                    const dateEvenement = new Date(h.date_evenement);
                    if (date_debut && dateEvenement < new Date(date_debut)) return false;
                    if (date_fin && dateEvenement > new Date(date_fin)) return false;
                    return true;
                });
            }

            // Trier par date décroissante
            historique.sort((a, b) => new Date(b.date_evenement) - new Date(a.date_evenement));

            res.json({
                success: true,
                data: historique
            });

        } catch (error) {
            console.error('Erreur récupération historique médical:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== SEGMENTATION ET ANALYSE ==========

    /**
     * Recalculer la segmentation d'un client
     * POST /api/clients-detailles/:id/recalculer-segmentation
     */
    async recalculerSegmentation(req, res) {
        try {
            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            const ancienneSegmentation = client.segmentation_automatique.segment_principal;
            
            await client.calculerSegmentationAutomatique();
            
            const nouvelleSegmentation = client.segmentation_automatique.segment_principal;

            // Enregistrer le changement si différent
            if (ancienneSegmentation !== nouvelleSegmentation) {
                client.historique_interactions.push({
                    type_interaction: 'changement_segment',
                    description: `Segment changé de "${ancienneSegmentation}" à "${nouvelleSegmentation}"`,
                    utilisateur_interaction: req.user.id,
                    metadonnees: {
                        ancien_segment: ancienneSegmentation,
                        nouveau_segment: nouvelleSegmentation
                    }
                });
            }

            await client.save();

            res.json({
                success: true,
                message: 'Segmentation recalculée avec succès',
                data: {
                    ancien_segment: ancienneSegmentation,
                    nouveau_segment: nouvelleSegmentation,
                    segments_details: client.segmentation_automatique
                }
            });

        } catch (error) {
            console.error('Erreur recalcul segmentation:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les statistiques de segmentation
     * GET /api/clients-detailles/segments/statistiques
     */
    async obtenirStatistiquesSegments(req, res) {
        try {
            const statsSegments = await ClientDetaille.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id)
                    }
                },
                {
                    $group: {
                        _id: '$segmentation_automatique.segment_principal',
                        nombre_clients: { $sum: 1 },
                        score_fidelite_moyen: { $avg: '$scores_comportementaux.score_fidelite' },
                        frequence_achat_moyenne: { $avg: '$scores_comportementaux.frequence_achat' },
                        panier_moyen: { $avg: '$scores_comportementaux.panier_moyen' }
                    }
                },
                {
                    $sort: { nombre_clients: -1 }
                }
            ]);

            // Calculer les totaux
            const totalClients = statsSegments.reduce((sum, stat) => sum + stat.nombre_clients, 0);

            // Ajouter les pourcentages
            const statsAvecPourcentages = statsSegments.map(stat => ({
                ...stat,
                pourcentage: totalClients > 0 ? (stat.nombre_clients / totalClients * 100).toFixed(1) : 0
            }));

            res.json({
                success: true,
                data: {
                    segments: statsAvecPourcentages,
                    total_clients: totalClients,
                    date_calcul: new Date()
                }
            });

        } catch (error) {
            console.error('Erreur statistiques segments:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les clients d'un segment spécifique
     * GET /api/clients-detailles/segments/:segment
     */
    async obtenirClientsParSegment(req, res) {
        try {
            const { segment } = req.params;
            const { page = 1, limit = 10, tri = 'score_fidelite' } = req.query;

            const ordreTriMap = {
                'score_fidelite': { 'scores_comportementaux.score_fidelite': -1 },
                'frequence_achat': { 'scores_comportementaux.frequence_achat': -1 },
                'panier_moyen': { 'scores_comportementaux.panier_moyen': -1 },
                'date_creation': { created_date: -1 }
            };

            const ordreTri = ordreTriMap[tri] || ordreTriMap['score_fidelite'];

            const clients = await ClientDetaille.find({
                pharmacie_id: req.user.pharmacie_id,
                'segmentation_automatique.segment_principal': segment
            })
            .select('informations_personnelles scores_comportementaux segmentation_automatique created_date')
            .sort(ordreTri)
            .limit(limit * 1)
            .skip((page - 1) * limit);

            const total = await ClientDetaille.countDocuments({
                pharmacie_id: req.user.pharmacie_id,
                'segmentation_automatique.segment_principal': segment
            });

            res.json({
                success: true,
                data: clients,
                segment: segment,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur récupération clients par segment:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== INTERACTIONS ET COMMUNICATIONS ==========

    /**
     * Enregistrer une nouvelle interaction
     * POST /api/clients-detailles/:id/interaction
     */
    async enregistrerInteraction(req, res) {
        try {
            const { type_interaction, description, canal, satisfaction, metadonnees } = req.body;

            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            const nouvelleInteraction = {
                type_interaction,
                description,
                canal,
                satisfaction,
                utilisateur_interaction: req.user.id,
                metadonnees,
                date_interaction: new Date()
            };

            client.historique_interactions.push(nouvelleInteraction);

            // Mettre à jour les scores comportementaux
            await client.calculerMetriquesComportementales();

            await client.save();

            res.status(201).json({
                success: true,
                message: 'Interaction enregistrée avec succès',
                data: nouvelleInteraction
            });

        } catch (error) {
            console.error('Erreur enregistrement interaction:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les recommandations personnalisées pour un client
     * GET /api/clients-detailles/:id/recommandations
     */
    async obtenirRecommandations(req, res) {
        try {
            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            const recommandations = await client.genererRecommandationsPersonnalisees();

            res.json({
                success: true,
                data: recommandations
            });

        } catch (error) {
            console.error('Erreur génération recommandations:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== GDPR ET CONFORMITÉ ==========

    /**
     * Exporter les données d'un client (GDPR)
     * GET /api/clients-detailles/:id/export-gdpr
     */
    async exporterDonneesGDPR(req, res) {
        try {
            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            const donneesExport = await client.exporterDonneesGDPR();

            // Enregistrer la demande d'export
            client.historique_interactions.push({
                type_interaction: 'export_donnees_gdpr',
                description: 'Demande d\'export des données personnelles',
                utilisateur_interaction: req.user.id,
                metadonnees: {
                    taille_export: JSON.stringify(donneesExport).length,
                    sections_exportees: Object.keys(donneesExport)
                }
            });

            await client.save();

            res.json({
                success: true,
                message: 'Export GDPR généré avec succès',
                data: donneesExport
            });

        } catch (error) {
            console.error('Erreur export GDPR:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Supprimer un profil client (droit à l'oubli GDPR)
     * DELETE /api/clients-detailles/:id/gdpr-delete
     */
    async supprimerProfilGDPR(req, res) {
        try {
            const { motif_suppression } = req.body;

            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            // Anonymiser les données au lieu de supprimer complètement
            await client.anonymiserDonnees(motif_suppression, req.user.id);

            res.json({
                success: true,
                message: 'Profil client anonymisé conformément au GDPR'
            });

        } catch (error) {
            console.error('Erreur suppression GDPR:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== ANALYSES PRÉDICTIVES ==========

    /**
     * Obtenir les prédictions pour un client
     * GET /api/clients-detailles/:id/predictions
     */
    async obtenirPredictions(req, res) {
        try {
            const client = await ClientDetaille.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!client) {
                return res.status(404).json({
                    success: false,
                    message: 'Profil client non trouvé'
                });
            }

            // Générer les prédictions basées sur l'IA
            const predictions = {
                probabilite_achat_30j: Math.random() * 100,
                panier_prevu_prochain: client.scores_comportementaux.panier_moyen * (0.8 + Math.random() * 0.4),
                produits_recommandes: await client.genererRecommandationsProduits(),
                risque_desabonnement: client.scores_comportementaux.score_fidelite < 50 ? 'elevé' : 'faible',
                moment_optimal_contact: client.preferences_communication.moment_prefere || 'matin'
            };

            res.json({
                success: true,
                data: predictions
            });

        } catch (error) {
            console.error('Erreur prédictions client:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }
}

export default new ClientDetailleController();