import { CreneauDisponibilite, RendezVous } from '../models/rendezVousModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

class RendezVousController {

    // ========== GESTION DES CRÉNEAUX DISPONIBLES ==========

    /**
     * Créer des créneaux de disponibilité
     * POST /api/rendez-vous/creneaux
     */
    async creerCreneaux(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const { 
                date_debut, 
                date_fin, 
                heures_debut, 
                heures_fin, 
                duree_creneau_minutes,
                jours_semaine,
                types_services 
            } = req.body;

            // Générer automatiquement les créneaux
            const creneaux = await CreneauDisponibilite.genererCreneauxAutomatiques({
                pharmacie_id: req.user.pharmacie_id,
                date_debut: new Date(date_debut),
                date_fin: new Date(date_fin),
                heures_debut,
                heures_fin,
                duree_creneau_minutes,
                jours_semaine,
                types_services,
                created_by: req.user.id
            });

            res.status(201).json({
                success: true,
                message: `${creneaux.length} créneaux créés avec succès`,
                data: creneaux
            });

        } catch (error) {
            console.error('Erreur création créneaux:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les créneaux disponibles
     * GET /api/rendez-vous/creneaux/disponibles
     */
    async obtenirCreneauxDisponibles(req, res) {
        try {
            const { 
                date_debut, 
                date_fin, 
                type_service, 
                professionnel_id,
                seulement_libres = true 
            } = req.query;

            const filtre = { 
                pharmacie_id: req.user.pharmacie_id,
                statut: 'actif'
            };

            // Filtres de date
            if (date_debut || date_fin) {
                filtre.date_creneau = {};
                if (date_debut) filtre.date_creneau.$gte = new Date(date_debut);
                if (date_fin) filtre.date_creneau.$lte = new Date(date_fin);
            }

            // Filtres additionnels
            if (type_service) filtre.type_service = type_service;
            if (professionnel_id) filtre.professionnel_assigne = professionnel_id;
            if (seulement_libres === 'true') filtre.est_reserve = false;

            const creneaux = await CreneauDisponibilite.find(filtre)
                .populate('professionnel_assigne', 'nom prenom specialite')
                .sort({ date_creneau: 1, heure_debut: 1 })
                .limit(100); // Limiter pour les performances

            // Grouper par date pour une meilleure lisibilité
            const creneauxGroupes = creneaux.reduce((acc, creneau) => {
                const dateKey = creneau.date_creneau.toISOString().split('T')[0];
                if (!acc[dateKey]) acc[dateKey] = [];
                acc[dateKey].push(creneau);
                return acc;
            }, {});

            res.json({
                success: true,
                data: creneauxGroupes,
                total_creneaux: creneaux.length
            });

        } catch (error) {
            console.error('Erreur récupération créneaux:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour un créneau
     * PUT /api/rendez-vous/creneaux/:id
     */
    async mettreAJourCreneau(req, res) {
        try {
            const creneau = await CreneauDisponibilite.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!creneau) {
                return res.status(404).json({
                    success: false,
                    message: 'Créneau non trouvé'
                });
            }

            // Vérifier si le créneau peut être modifié
            if (creneau.est_reserve && !req.body.force_modification) {
                return res.status(400).json({
                    success: false,
                    message: 'Impossible de modifier un créneau réservé sans forcer'
                });
            }

            // Appliquer les modifications
            Object.assign(creneau, req.body);
            creneau.updated_date = new Date();

            await creneau.save();

            res.json({
                success: true,
                message: 'Créneau mis à jour avec succès',
                data: creneau
            });

        } catch (error) {
            console.error('Erreur mise à jour créneau:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== GESTION DES RENDEZ-VOUS ==========

    /**
     * Créer un nouveau rendez-vous
     * POST /api/rendez-vous
     */
    async creerRendezVous(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const { creneau_id, client_id, ...autresChamps } = req.body;

            // Vérifier la disponibilité du créneau
            const creneau = await CreneauDisponibilite.findOne({
                _id: creneau_id,
                pharmacie_id: req.user.pharmacie_id,
                est_reserve: false,
                statut: 'actif'
            });

            if (!creneau) {
                return res.status(400).json({
                    success: false,
                    message: 'Créneau non disponible ou déjà réservé'
                });
            }

            // Créer le rendez-vous
            const rendezVous = new RendezVous({
                ...autresChamps,
                creneau_id,
                client_id,
                pharmacie_id: req.user.pharmacie_id,
                created_by: req.user.id,
                numero_rdv: await this.genererNumeroRdv()
            });

            await rendezVous.save();

            // Réserver le créneau
            await creneau.reserverCreneau(rendezVous._id);

            // Programmer les notifications
            await rendezVous.programmerNotifications();

            res.status(201).json({
                success: true,
                message: 'Rendez-vous créé avec succès',
                data: rendezVous
            });

        } catch (error) {
            console.error('Erreur création rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir tous les rendez-vous
     * GET /api/rendez-vous
     */
    async obtenirRendezVous(req, res) {
        try {
            const { 
                page = 1, 
                limit = 20, 
                statut, 
                client_id, 
                date_debut, 
                date_fin,
                type_service,
                professionnel_id 
            } = req.query;

            const filtre = { pharmacie_id: req.user.pharmacie_id };
            
            if (statut) filtre.statut = statut;
            if (client_id) filtre.client_id = client_id;
            if (type_service) filtre.type_service = type_service;
            if (professionnel_id) filtre.professionnel_assigne = professionnel_id;

            // Filtre de date via le créneau
            let pipeline = [
                { $match: filtre },
                {
                    $lookup: {
                        from: 'creneaudisponibilites',
                        localField: 'creneau_id',
                        foreignField: '_id',
                        as: 'creneau'
                    }
                },
                { $unwind: '$creneau' }
            ];

            // Ajouter filtre de date si nécessaire
            if (date_debut || date_fin) {
                const dateFilter = {};
                if (date_debut) dateFilter.$gte = new Date(date_debut);
                if (date_fin) dateFilter.$lte = new Date(date_fin);
                pipeline.push({ $match: { 'creneau.date_creneau': dateFilter } });
            }

            // Ajouter pagination et tri
            pipeline.push(
                { $sort: { 'creneau.date_creneau': 1, 'creneau.heure_debut': 1 } },
                { $skip: (page - 1) * limit },
                { $limit: parseInt(limit) }
            );

            const rendezVous = await RendezVous.aggregate(pipeline);

            // Compter le total
            const totalPipeline = [...pipeline.slice(0, -2)]; // Enlever skip et limit
            totalPipeline.push({ $count: 'total' });
            const totalResult = await RendezVous.aggregate(totalPipeline);
            const total = totalResult[0]?.total || 0;

            res.json({
                success: true,
                data: rendezVous,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur récupération rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir un rendez-vous par ID
     * GET /api/rendez-vous/:id
     */
    async obtenirRendezVous(req, res) {
        try {
            const rendezVous = await RendezVous.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            })
            .populate('creneau_id')
            .populate('client_id', 'nom prenom email telephone')
            .populate('created_by', 'nom email');

            if (!rendezVous) {
                return res.status(404).json({
                    success: false,
                    message: 'Rendez-vous non trouvé'
                });
            }

            res.json({
                success: true,
                data: rendezVous
            });

        } catch (error) {
            console.error('Erreur récupération rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Confirmer un rendez-vous
     * POST /api/rendez-vous/:id/confirmer
     */
    async confirmerRendezVous(req, res) {
        try {
            const { notes_confirmation } = req.body;

            const rendezVous = await RendezVous.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!rendezVous) {
                return res.status(404).json({
                    success: false,
                    message: 'Rendez-vous non trouvé'
                });
            }

            await rendezVous.confirmerRendezVous(req.user.id, notes_confirmation);

            res.json({
                success: true,
                message: 'Rendez-vous confirmé avec succès',
                data: rendezVous
            });

        } catch (error) {
            console.error('Erreur confirmation rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Annuler un rendez-vous
     * POST /api/rendez-vous/:id/annuler
     */
    async annulerRendezVous(req, res) {
        try {
            const { motif_annulation, notifier_client = true } = req.body;

            const rendezVous = await RendezVous.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!rendezVous) {
                return res.status(404).json({
                    success: false,
                    message: 'Rendez-vous non trouvé'
                });
            }

            await rendezVous.annulerRendezVous(motif_annulation, req.user.id, notifier_client);

            res.json({
                success: true,
                message: 'Rendez-vous annulé avec succès',
                data: rendezVous
            });

        } catch (error) {
            console.error('Erreur annulation rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Marquer un rendez-vous comme terminé
     * POST /api/rendez-vous/:id/terminer
     */
    async terminerRendezVous(req, res) {
        try {
            const { 
                notes_consultation, 
                prescriptions, 
                prochaine_visite,
                satisfaction_client,
                duree_reelle_minutes 
            } = req.body;

            const rendezVous = await RendezVous.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!rendezVous) {
                return res.status(404).json({
                    success: false,
                    message: 'Rendez-vous non trouvé'
                });
            }

            await rendezVous.terminerRendezVous({
                notes_consultation,
                prescriptions,
                prochaine_visite,
                satisfaction_client,
                duree_reelle_minutes,
                professionnel_id: req.user.id
            });

            res.json({
                success: true,
                message: 'Rendez-vous terminé avec succès',
                data: rendezVous
            });

        } catch (error) {
            console.error('Erreur fin rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Reprogrammer un rendez-vous
     * POST /api/rendez-vous/:id/reprogrammer
     */
    async reprogrammerRendezVous(req, res) {
        try {
            const { nouveau_creneau_id, motif_reprogrammation } = req.body;

            const rendezVous = await RendezVous.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!rendezVous) {
                return res.status(404).json({
                    success: false,
                    message: 'Rendez-vous non trouvé'
                });
            }

            // Vérifier la disponibilité du nouveau créneau
            const nouveauCreneau = await CreneauDisponibilite.findOne({
                _id: nouveau_creneau_id,
                pharmacie_id: req.user.pharmacie_id,
                est_reserve: false,
                statut: 'actif'
            });

            if (!nouveauCreneau) {
                return res.status(400).json({
                    success: false,
                    message: 'Nouveau créneau non disponible'
                });
            }

            await rendezVous.reprogrammerRendezVous(
                nouveau_creneau_id, 
                motif_reprogrammation, 
                req.user.id
            );

            res.json({
                success: true,
                message: 'Rendez-vous reprogrammé avec succès',
                data: rendezVous
            });

        } catch (error) {
            console.error('Erreur reprogrammation rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== NOTIFICATIONS ET RAPPELS ==========

    /**
     * Envoyer un rappel manuel
     * POST /api/rendez-vous/:id/rappel
     */
    async envoyerRappel(req, res) {
        try {
            const { type_rappel, canal, message_personnalise } = req.body;

            const rendezVous = await RendezVous.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!rendezVous) {
                return res.status(404).json({
                    success: false,
                    message: 'Rendez-vous non trouvé'
                });
            }

            await rendezVous.envoyerRappel(type_rappel, canal, message_personnalise);

            res.json({
                success: true,
                message: 'Rappel envoyé avec succès'
            });

        } catch (error) {
            console.error('Erreur envoi rappel:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les notifications en attente
     * GET /api/rendez-vous/notifications/attente
     */
    async obtenirNotificationsAttente(req, res) {
        try {
            const maintenant = new Date();
            const dans24h = new Date(maintenant.getTime() + 24 * 60 * 60 * 1000);

            const notifications = await RendezVous.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        statut: { $in: ['programme', 'confirme'] },
                        'notifications.date_envoi_prevue': {
                            $gte: maintenant,
                            $lte: dans24h
                        },
                        'notifications.statut': 'programme'
                    }
                },
                {
                    $unwind: '$notifications'
                },
                {
                    $match: {
                        'notifications.date_envoi_prevue': {
                            $gte: maintenant,
                            $lte: dans24h
                        },
                        'notifications.statut': 'programme'
                    }
                },
                {
                    $lookup: {
                        from: 'creneaudisponibilites',
                        localField: 'creneau_id',
                        foreignField: '_id',
                        as: 'creneau'
                    }
                },
                {
                    $sort: { 'notifications.date_envoi_prevue': 1 }
                }
            ]);

            res.json({
                success: true,
                data: notifications,
                total: notifications.length
            });

        } catch (error) {
            console.error('Erreur récupération notifications:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== STATISTIQUES ET ANALYSES ==========

    /**
     * Obtenir les statistiques des rendez-vous
     * GET /api/rendez-vous/statistiques
     */
    async obtenirStatistiques(req, res) {
        try {
            const { periode = '30', type_service } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            const pipeline = [
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        created_date: { $gte: dateDebut },
                        ...(type_service && { type_service })
                    }
                },
                {
                    $lookup: {
                        from: 'creneaudisponibilites',
                        localField: 'creneau_id',
                        foreignField: '_id',
                        as: 'creneau'
                    }
                },
                { $unwind: '$creneau' },
                {
                    $group: {
                        _id: '$statut',
                        nombre: { $sum: 1 },
                        duree_moyenne: { $avg: '$consultation.duree_reelle_minutes' },
                        satisfaction_moyenne: { $avg: '$consultation.satisfaction_client' }
                    }
                }
            ];

            const statistiques = await RendezVous.aggregate(pipeline);

            // Statistiques par jour
            const statsParJour = await RendezVous.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        created_date: { $gte: dateDebut }
                    }
                },
                {
                    $lookup: {
                        from: 'creneaudisponibilites',
                        localField: 'creneau_id',
                        foreignField: '_id',
                        as: 'creneau'
                    }
                },
                { $unwind: '$creneau' },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: '%Y-%m-%d', date: '$creneau.date_creneau' }
                        },
                        nombre_rdv: { $sum: 1 },
                        taux_presence: {
                            $avg: {
                                $cond: [{ $eq: ['$statut', 'termine'] }, 1, 0]
                            }
                        }
                    }
                },
                { $sort: { '_id': 1 } }
            ]);

            res.json({
                success: true,
                data: {
                    statistiques_generales: statistiques,
                    evolution_quotidienne: statsParJour,
                    periode: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur statistiques rendez-vous:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir le planning d'un professionnel
     * GET /api/rendez-vous/planning/:professionnelId
     */
    async obtenirPlanningProfessionnel(req, res) {
        try {
            const { date_debut, date_fin } = req.query;
            const { professionnelId } = req.params;

            const dateDebutFilter = date_debut ? new Date(date_debut) : new Date();
            const dateFinFilter = date_fin ? new Date(date_fin) : new Date(dateDebutFilter.getTime() + 7 * 24 * 60 * 60 * 1000);

            const planning = await RendezVous.aggregate([
                {
                    $lookup: {
                        from: 'creneaudisponibilites',
                        localField: 'creneau_id',
                        foreignField: '_id',
                        as: 'creneau'
                    }
                },
                { $unwind: '$creneau' },
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        'creneau.professionnel_assigne': mongoose.Types.ObjectId(professionnelId),
                        'creneau.date_creneau': {
                            $gte: dateDebutFilter,
                            $lte: dateFinFilter
                        }
                    }
                },
                {
                    $sort: { 'creneau.date_creneau': 1, 'creneau.heure_debut': 1 }
                }
            ]);

            // Grouper par date
            const planningGroupe = planning.reduce((acc, rdv) => {
                const dateKey = rdv.creneau.date_creneau.toISOString().split('T')[0];
                if (!acc[dateKey]) acc[dateKey] = [];
                acc[dateKey].push(rdv);
                return acc;
            }, {});

            res.json({
                success: true,
                data: planningGroupe,
                professionnel_id: professionnelId,
                periode: { debut: dateDebutFilter, fin: dateFinFilter }
            });

        } catch (error) {
            console.error('Erreur planning professionnel:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MÉTHODES UTILITAIRES ==========

    /**
     * Générer un numéro de rendez-vous unique
     */
    async genererNumeroRdv() {
        const date = new Date();
        const annee = date.getFullYear().toString().slice(-2);
        const mois = (date.getMonth() + 1).toString().padStart(2, '0');
        const jour = date.getDate().toString().padStart(2, '0');
        
        // Compter les RDV du jour
        const debutJour = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const finJour = new Date(debutJour.getTime() + 24 * 60 * 60 * 1000);
        
        const nombreRdvJour = await RendezVous.countDocuments({
            created_date: { $gte: debutJour, $lt: finJour }
        });
        
        const numeroSequence = (nombreRdvJour + 1).toString().padStart(3, '0');
        
        return `RDV${annee}${mois}${jour}${numeroSequence}`;
    }
}

export default new RendezVousController();