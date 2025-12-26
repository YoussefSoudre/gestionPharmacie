import { ProgrammeFidelite, Recompense, Leaderboard } from '../models/fideliteModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

class FideliteController {
    
    // ========== PROGRAMME DE FIDÉLITÉ ==========
    
    /**
     * Créer un nouveau programme de fidélité
     * POST /api/fidelite/programme
     */
    async creerProgramme(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const programmeFidelite = new ProgrammeFidelite({
                ...req.body,
                pharmacie_id: req.user.pharmacie_id,
                created_by: req.user.id
            });

            await programmeFidelite.save();

            res.status(201).json({
                success: true,
                message: 'Programme de fidélité créé avec succès',
                data: programmeFidelite
            });

        } catch (error) {
            console.error('Erreur création programme fidélité:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir tous les programmes de fidélité de la pharmacie
     * GET /api/fidelite/programmes
     */
    async obtenirProgrammes(req, res) {
        try {
            const { page = 1, limit = 10, statut, type } = req.query;
            
            const filtre = { pharmacie_id: req.user.pharmacie_id };
            if (statut) filtre.statut = statut;
            if (type) filtre['configuration.type_programme'] = type;

            const programmes = await ProgrammeFidelite.find(filtre)
                .populate('created_by', 'nom email')
                .sort({ created_date: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await ProgrammeFidelite.countDocuments(filtre);

            res.json({
                success: true,
                data: programmes,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur récupération programmes:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir un programme de fidélité par ID
     * GET /api/fidelite/programme/:id
     */
    async obtenirProgramme(req, res) {
        try {
            const programme = await ProgrammeFidelite.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            }).populate('created_by', 'nom email');

            if (!programme) {
                return res.status(404).json({
                    success: false,
                    message: 'Programme de fidélité non trouvé'
                });
            }

            // Calculer les statistiques du programme
            const statistiques = await programme.calculerStatistiques();

            res.json({
                success: true,
                data: {
                    ...programme.toObject(),
                    statistiques
                }
            });

        } catch (error) {
            console.error('Erreur récupération programme:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour un programme de fidélité
     * PUT /api/fidelite/programme/:id
     */
    async mettreAJourProgramme(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const programme = await ProgrammeFidelite.findOneAndUpdate(
                { _id: req.params.id, pharmacie_id: req.user.pharmacie_id },
                { ...req.body, updated_date: new Date() },
                { new: true, runValidators: true }
            );

            if (!programme) {
                return res.status(404).json({
                    success: false,
                    message: 'Programme de fidélité non trouvé'
                });
            }

            res.json({
                success: true,
                message: 'Programme mis à jour avec succès',
                data: programme
            });

        } catch (error) {
            console.error('Erreur mise à jour programme:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Supprimer un programme de fidélité
     * DELETE /api/fidelite/programme/:id
     */
    async supprimerProgramme(req, res) {
        try {
            const programme = await ProgrammeFidelite.findOneAndDelete({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!programme) {
                return res.status(404).json({
                    success: false,
                    message: 'Programme de fidélité non trouvé'
                });
            }

            res.json({
                success: true,
                message: 'Programme supprimé avec succès'
            });

        } catch (error) {
            console.error('Erreur suppression programme:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== GESTION DES POINTS ==========

    /**
     * Ajouter des points à un client
     * POST /api/fidelite/points/ajouter
     */
    async ajouterPoints(req, res) {
        try {
            const { client_id, points, programme_id, type_transaction, reference_transaction } = req.body;

            const programme = await ProgrammeFidelite.findOne({
                _id: programme_id,
                pharmacie_id: req.user.pharmacie_id,
                statut: 'actif'
            });

            if (!programme) {
                return res.status(404).json({
                    success: false,
                    message: 'Programme de fidélité non trouvé ou inactif'
                });
            }

            const resultat = await programme.ajouterPoints(
                client_id,
                points,
                type_transaction,
                reference_transaction
            );

            res.json({
                success: true,
                message: 'Points ajoutés avec succès',
                data: resultat
            });

        } catch (error) {
            console.error('Erreur ajout points:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Utiliser des points pour une récompense
     * POST /api/fidelite/points/utiliser
     */
    async utiliserPoints(req, res) {
        try {
            const { client_id, points, programme_id, type_utilisation, description } = req.body;

            const programme = await ProgrammeFidelite.findOne({
                _id: programme_id,
                pharmacie_id: req.user.pharmacie_id,
                statut: 'actif'
            });

            if (!programme) {
                return res.status(404).json({
                    success: false,
                    message: 'Programme de fidélité non trouvé ou inactif'
                });
            }

            const resultat = await programme.utiliserPoints(
                client_id,
                points,
                type_utilisation,
                description
            );

            res.json({
                success: true,
                message: 'Points utilisés avec succès',
                data: resultat
            });

        } catch (error) {
            console.error('Erreur utilisation points:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir le solde de points d'un client
     * GET /api/fidelite/points/:clientId
     */
    async obtenirSoldePoints(req, res) {
        try {
            const { clientId } = req.params;
            const { programme_id } = req.query;

            const programme = await ProgrammeFidelite.findOne({
                _id: programme_id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!programme) {
                return res.status(404).json({
                    success: false,
                    message: 'Programme de fidélité non trouvé'
                });
            }

            const solde = await programme.obtenirSoldeClient(clientId);

            res.json({
                success: true,
                data: solde
            });

        } catch (error) {
            console.error('Erreur récupération solde:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== RÉCOMPENSES ==========

    /**
     * Créer une nouvelle récompense
     * POST /api/fidelite/recompense
     */
    async creerRecompense(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const recompense = new Recompense({
                ...req.body,
                pharmacie_id: req.user.pharmacie_id,
                created_by: req.user.id
            });

            await recompense.save();

            res.status(201).json({
                success: true,
                message: 'Récompense créée avec succès',
                data: recompense
            });

        } catch (error) {
            console.error('Erreur création récompense:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir toutes les récompenses
     * GET /api/fidelite/recompenses
     */
    async obtenirRecompenses(req, res) {
        try {
            const { page = 1, limit = 10, categorie, statut, disponible } = req.query;
            
            const filtre = { pharmacie_id: req.user.pharmacie_id };
            if (categorie) filtre.categorie = categorie;
            if (statut) filtre.statut = statut;
            if (disponible === 'true') {
                filtre.statut = 'active';
                filtre['disponibilite.stock_actuel'] = { $gt: 0 };
            }

            const recompenses = await Recompense.find(filtre)
                .populate('created_by', 'nom email')
                .sort({ 'cout_points': 1, created_date: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await Recompense.countDocuments(filtre);

            res.json({
                success: true,
                data: recompenses,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });

        } catch (error) {
            console.error('Erreur récupération récompenses:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Échanger des points contre une récompense
     * POST /api/fidelite/recompense/:id/echanger
     */
    async echangerRecompense(req, res) {
        try {
            const { client_id, quantite = 1 } = req.body;

            const recompense = await Recompense.findOne({
                _id: req.params.id,
                pharmacie_id: req.user.pharmacie_id,
                statut: 'active'
            });

            if (!recompense) {
                return res.status(404).json({
                    success: false,
                    message: 'Récompense non trouvée ou inactive'
                });
            }

            const resultat = await recompense.echangerRecompense(client_id, quantite);

            res.json({
                success: true,
                message: 'Récompense échangée avec succès',
                data: resultat
            });

        } catch (error) {
            console.error('Erreur échange récompense:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== LEADERBOARD ==========

    /**
     * Obtenir le leaderboard des pharmacies
     * GET /api/fidelite/leaderboard
     */
    async obtenirLeaderboard(req, res) {
        try {
            const { periode = 'mensuel', limite = 10 } = req.query;

            const leaderboard = await Leaderboard.obtenirClassementPeriode(periode, parseInt(limite));

            // Calculer la position de la pharmacie actuelle
            const positionActuelle = leaderboard.findIndex(
                entry => entry.pharmacie_id.toString() === req.user.pharmacie_id.toString()
            ) + 1;

            res.json({
                success: true,
                data: {
                    classement: leaderboard,
                    position_actuelle: positionActuelle || null,
                    periode,
                    total_pharmacies: leaderboard.length
                }
            });

        } catch (error) {
            console.error('Erreur récupération leaderboard:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour le score de la pharmacie
     * POST /api/fidelite/leaderboard/update
     */
    async mettreAJourScore(req, res) {
        try {
            const { points_ajoutes, type_activite, details } = req.body;

            const leaderboard = await Leaderboard.findOne({
                pharmacie_id: req.user.pharmacie_id,
                periode_type: 'mensuel',
                statut: 'actif'
            });

            if (leaderboard) {
                await leaderboard.ajouterPoints(points_ajoutes, type_activite, details);
            } else {
                // Créer une nouvelle entrée leaderboard
                const nouveauLeaderboard = new Leaderboard({
                    pharmacie_id: req.user.pharmacie_id,
                    periode_type: 'mensuel',
                    score_total: points_ajoutes,
                    activites: [{
                        type_activite,
                        points_gagnes: points_ajoutes,
                        details,
                        date: new Date()
                    }]
                });
                await nouveauLeaderboard.save();
            }

            res.json({
                success: true,
                message: 'Score mis à jour avec succès'
            });

        } catch (error) {
            console.error('Erreur mise à jour score:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== ANALYSES ET STATISTIQUES ==========

    /**
     * Obtenir les statistiques de fidélité
     * GET /api/fidelite/statistiques
     */
    async obtenirStatistiques(req, res) {
        try {
            const { periode = '30', programme_id } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            // Statistiques des programmes
            const statsProgram = await ProgrammeFidelite.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        ...(programme_id && { _id: mongoose.Types.ObjectId(programme_id) })
                    }
                },
                {
                    $project: {
                        nom_programme: 1,
                        nombre_clients: { $size: '$clients_inscrits' },
                        points_distribues: {
                            $sum: {
                                $map: {
                                    input: '$clients_inscrits',
                                    as: 'client',
                                    in: '$$client.solde_points'
                                }
                            }
                        }
                    }
                }
            ]);

            // Statistiques des récompenses
            const statsRecompenses = await Recompense.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        'historique_echanges.date_echange': { $gte: dateDebut }
                    }
                },
                {
                    $unwind: '$historique_echanges'
                },
                {
                    $match: {
                        'historique_echanges.date_echange': { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: '$categorie',
                        nombre_echanges: { $sum: '$historique_echanges.quantite_echangee' },
                        points_utilises: { $sum: { $multiply: ['$cout_points', '$historique_echanges.quantite_echangee'] } }
                    }
                }
            ]);

            res.json({
                success: true,
                data: {
                    programmes: statsProgram,
                    recompenses: statsRecompenses,
                    periode: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur récupération statistiques:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les clients les plus fidèles
     * GET /api/fidelite/top-clients
     */
    async obtenirTopClients(req, res) {
        try {
            const { programme_id, limite = 10 } = req.query;

            const programme = await ProgrammeFidelite.findOne({
                _id: programme_id,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!programme) {
                return res.status(404).json({
                    success: false,
                    message: 'Programme de fidélité non trouvé'
                });
            }

            const topClients = programme.clients_inscrits
                .sort((a, b) => b.solde_points - a.solde_points)
                .slice(0, parseInt(limite))
                .map(client => ({
                    client_id: client.client_id,
                    solde_points: client.solde_points,
                    niveau_actuel: client.niveau_actuel,
                    date_inscription: client.date_inscription,
                    nombre_transactions: client.historique_points.filter(h => h.type_transaction === 'gain').length
                }));

            res.json({
                success: true,
                data: topClients
            });

        } catch (error) {
            console.error('Erreur récupération top clients:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }
}

export default new FideliteController();