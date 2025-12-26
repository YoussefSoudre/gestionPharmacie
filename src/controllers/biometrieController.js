import { DonneesBiometriques, HistoriqueAuthentificationBiometrique, ConfigurationBiometriePharmacie } from '../models/biometrieModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';
import crypto from 'crypto';

class BiometrieController {

    // ========== GESTION DES DONNÉES BIOMÉTRIQUES ==========

    /**
     * Enregistrer de nouvelles données biométriques
     * POST /api/biometrie/enregistrer
     */
    async enregistrerDonneesBiometriques(req, res) {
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
                utilisateur_id, 
                type_biometrie, 
                donnees_biometriques,
                metadonnees_capture 
            } = req.body;

            // Vérifier si l'utilisateur a déjà des données biométriques de ce type
            const donneesExistantes = await DonneesBiometriques.findOne({
                utilisateur_id,
                type_biometrie,
                pharmacie_id: req.user.pharmacie_id,
                statut: 'actif'
            });

            if (donneesExistantes) {
                return res.status(409).json({
                    success: false,
                    message: `Données biométriques ${type_biometrie} déjà enregistrées pour cet utilisateur`
                });
            }

            // Chiffrer les données biométriques
            const donneesChiffrees = this.chiffrerDonneesBiometriques(donnees_biometriques);

            const nouvelleDonneesBiometriques = new DonneesBiometriques({
                utilisateur_id,
                pharmacie_id: req.user.pharmacie_id,
                type_biometrie,
                donnees_biometriques: donneesChiffrees,
                hash_verification: this.genererHashVerification(donnees_biometriques),
                metadonnees_capture,
                created_by: req.user.id
            });

            await nouvelleDonneesBiometriques.save();

            // Ne pas retourner les données sensibles
            const reponse = nouvelleDonneesBiometriques.toObject();
            delete reponse.donnees_biometriques;
            delete reponse.hash_verification;

            res.status(201).json({
                success: true,
                message: 'Données biométriques enregistrées avec succès',
                data: reponse
            });

        } catch (error) {
            console.error('Erreur enregistrement biométrie:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Effectuer une authentification biométrique
     * POST /api/biometrie/authentifier
     */
    async authentifierBiometrie(req, res) {
        try {
            const { 
                utilisateur_id, 
                type_biometrie, 
                donnees_authentification,
                metadonnees_authentification 
            } = req.body;

            // Récupérer les données biométriques enregistrées
            const donneesEnregistrees = await DonneesBiometriques.findOne({
                utilisateur_id,
                type_biometrie,
                pharmacie_id: req.user.pharmacie_id,
                statut: 'actif'
            });

            if (!donneesEnregistrees) {
                await this.enregistrerTentativeAuthentification(
                    utilisateur_id, 
                    type_biometrie, 
                    false, 
                    'donnees_non_trouvees',
                    req.user.pharmacie_id,
                    metadonnees_authentification
                );

                return res.status(404).json({
                    success: false,
                    message: 'Aucune donnée biométrique enregistrée pour cet utilisateur'
                });
            }

            // Effectuer la comparaison biométrique
            const resultatComparaison = await this.comparerDonneesBiometriques(
                donnees_authentification,
                donneesEnregistrees.donnees_biometriques,
                type_biometrie
            );

            const authentificationReussie = resultatComparaison.score_similarite >= 
                this.obtenirSeuilAuthentification(type_biometrie);

            // Mettre à jour les statistiques
            await donneesEnregistrees.mettreAJourStatistiques(authentificationReussie);

            // Enregistrer la tentative d'authentification
            await this.enregistrerTentativeAuthentification(
                utilisateur_id,
                type_biometrie,
                authentificationReussie,
                authentificationReussie ? 'succes' : 'echec_comparaison',
                req.user.pharmacie_id,
                {
                    ...metadonnees_authentification,
                    score_similarite: resultatComparaison.score_similarite,
                    seuil_requis: this.obtenirSeuilAuthentification(type_biometrie)
                }
            );

            // Générer un token d'authentification si réussie
            let tokenAuthentification = null;
            if (authentificationReussie) {
                tokenAuthentification = this.genererTokenAuthentification(utilisateur_id, type_biometrie);
            }

            res.json({
                success: authentificationReussie,
                message: authentificationReussie ? 
                    'Authentification biométrique réussie' : 
                    'Authentification biométrique échouée',
                data: {
                    authentifie: authentificationReussie,
                    score_similarite: resultatComparaison.score_similarite,
                    type_biometrie,
                    token_authentification: tokenAuthentification,
                    duree_validite_token: authentificationReussie ? '1h' : null
                }
            });

        } catch (error) {
            console.error('Erreur authentification biométrique:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Obtenir les données biométriques d'un utilisateur
     * GET /api/biometrie/utilisateur/:utilisateurId
     */
    async obtenirDonneesBiometriquesUtilisateur(req, res) {
        try {
            const { utilisateurId } = req.params;
            const { inclure_statistiques = false } = req.query;

            const donneesBiometriques = await DonneesBiometriques.find({
                utilisateur_id: utilisateurId,
                pharmacie_id: req.user.pharmacie_id
            }).select('-donnees_biometriques -hash_verification'); // Exclure les données sensibles

            if (donneesBiometriques.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Aucune donnée biométrique trouvée pour cet utilisateur'
                });
            }

            let statistiques = null;
            if (inclure_statistiques === 'true') {
                statistiques = await this.calculerStatistiquesUtilisateur(utilisateurId, req.user.pharmacie_id);
            }

            res.json({
                success: true,
                data: {
                    donnees_biometriques: donneesBiometriques,
                    statistiques
                }
            });

        } catch (error) {
            console.error('Erreur récupération données biométriques:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Mettre à jour des données biométriques
     * PUT /api/biometrie/:donneesId
     */
    async mettreAJourDonneesBiometriques(req, res) {
        try {
            const { donneesId } = req.params;
            const { nouvelles_donnees, metadonnees_capture } = req.body;

            const donneesBiometriques = await DonneesBiometriques.findOne({
                _id: donneesId,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!donneesBiometriques) {
                return res.status(404).json({
                    success: false,
                    message: 'Données biométriques non trouvées'
                });
            }

            // Chiffrer les nouvelles données
            const donneesChiffrees = this.chiffrerDonneesBiometriques(nouvelles_donnees);

            // Archiver l'ancienne version
            donneesBiometriques.versions_precedentes.push({
                version: donneesBiometriques.version_actuelle,
                donnees_biometriques: donneesBiometriques.donnees_biometriques,
                hash_verification: donneesBiometriques.hash_verification,
                date_archivage: new Date()
            });

            // Mettre à jour avec les nouvelles données
            donneesBiometriques.donnees_biometriques = donneesChiffrees;
            donneesBiometriques.hash_verification = this.genererHashVerification(nouvelles_donnees);
            donneesBiometriques.version_actuelle += 1;
            donneesBiometriques.metadonnees_capture = metadonnees_capture;
            donneesBiometriques.updated_date = new Date();

            await donneesBiometriques.save();

            // Réponse sans données sensibles
            const reponse = donneesBiometriques.toObject();
            delete reponse.donnees_biometriques;
            delete reponse.hash_verification;
            delete reponse.versions_precedentes;

            res.json({
                success: true,
                message: 'Données biométriques mises à jour avec succès',
                data: reponse
            });

        } catch (error) {
            console.error('Erreur mise à jour biométrie:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Supprimer des données biométriques
     * DELETE /api/biometrie/:donneesId
     */
    async supprimerDonneesBiometriques(req, res) {
        try {
            const { donneesId } = req.params;

            const donneesBiometriques = await DonneesBiometriques.findOne({
                _id: donneesId,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!donneesBiometriques) {
                return res.status(404).json({
                    success: false,
                    message: 'Données biométriques non trouvées'
                });
            }

            // Marquer comme supprimé au lieu de supprimer définitivement (GDPR)
            donneesBiometriques.statut = 'supprime';
            donneesBiometriques.date_suppression = new Date();
            donneesBiometriques.updated_date = new Date();

            await donneesBiometriques.save();

            res.json({
                success: true,
                message: 'Données biométriques supprimées avec succès'
            });

        } catch (error) {
            console.error('Erreur suppression biométrie:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== HISTORIQUE DES AUTHENTIFICATIONS ==========

    /**
     * Obtenir l'historique des authentifications
     * GET /api/biometrie/historique
     */
    async obtenirHistoriqueAuthentifications(req, res) {
        try {
            const { 
                page = 1, 
                limit = 20,
                utilisateur_id,
                type_biometrie,
                resultat,
                date_debut,
                date_fin
            } = req.query;

            const filtre = { pharmacie_id: req.user.pharmacie_id };

            if (utilisateur_id) filtre.utilisateur_id = utilisateur_id;
            if (type_biometrie) filtre.type_biometrie = type_biometrie;
            if (resultat) filtre.resultat_authentification = resultat === 'true';

            // Filtre de date
            if (date_debut || date_fin) {
                filtre.date_authentification = {};
                if (date_debut) filtre.date_authentification.$gte = new Date(date_debut);
                if (date_fin) filtre.date_authentification.$lte = new Date(date_fin);
            }

            const historique = await HistoriqueAuthentificationBiometrique.find(filtre)
                .populate('utilisateur_id', 'nom prenom email')
                .sort({ date_authentification: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await HistoriqueAuthentificationBiometrique.countDocuments(filtre);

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
     * Obtenir les statistiques d'authentification biométrique
     * GET /api/biometrie/statistiques
     */
    async obtenirStatistiquesAuthentification(req, res) {
        try {
            const { periode = '30' } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            // Statistiques générales
            const statsGenerales = await HistoriqueAuthentificationBiometrique.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_authentification: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: null,
                        total_tentatives: { $sum: 1 },
                        tentatives_reussies: {
                            $sum: { $cond: ['$resultat_authentification', 1, 0] }
                        },
                        tentatives_echouees: {
                            $sum: { $cond: ['$resultat_authentification', 0, 1] }
                        },
                        duree_moyenne_ms: { $avg: '$duree_authentification_ms' }
                    }
                }
            ]);

            // Statistiques par type de biométrie
            const statsParType = await HistoriqueAuthentificationBiometrique.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_authentification: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: '$type_biometrie',
                        tentatives: { $sum: 1 },
                        succes: {
                            $sum: { $cond: ['$resultat_authentification', 1, 0] }
                        },
                        taux_succes: {
                            $avg: { $cond: ['$resultat_authentification', 1, 0] }
                        },
                        duree_moyenne: { $avg: '$duree_authentification_ms' }
                    }
                }
            ]);

            // Évolution temporelle
            const evolutionTemporelle = await HistoriqueAuthentificationBiometrique.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_authentification: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: '%Y-%m-%d', date: '$date_authentification' }
                        },
                        tentatives: { $sum: 1 },
                        succes: {
                            $sum: { $cond: ['$resultat_authentification', 1, 0] }
                        }
                    }
                },
                { $sort: { '_id': 1 } }
            ]);

            // Top utilisateurs
            const topUtilisateurs = await HistoriqueAuthentificationBiometrique.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_authentification: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: '$utilisateur_id',
                        tentatives: { $sum: 1 },
                        succes: {
                            $sum: { $cond: ['$resultat_authentification', 1, 0] }
                        }
                    }
                },
                {
                    $lookup: {
                        from: 'users',
                        localField: '_id',
                        foreignField: '_id',
                        as: 'utilisateur'
                    }
                },
                { $unwind: '$utilisateur' },
                { $sort: { tentatives: -1 } },
                { $limit: 10 }
            ]);

            res.json({
                success: true,
                data: {
                    statistiques_generales: statsGenerales[0] || {},
                    statistiques_par_type: statsParType,
                    evolution_temporelle: evolutionTemporelle,
                    top_utilisateurs: topUtilisateurs,
                    periode: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur statistiques authentification:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== CONFIGURATION ==========

    /**
     * Obtenir la configuration biométrique
     * GET /api/biometrie/configuration
     */
    async obtenirConfiguration(req, res) {
        try {
            const configuration = await ConfigurationBiometriePharmacie.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                // Créer une configuration par défaut
                const nouvelleConfig = new ConfigurationBiometriePharmacie({
                    pharmacie_id: req.user.pharmacie_id,
                    created_by: req.user.id
                });
                await nouvelleConfig.save();

                return res.json({
                    success: true,
                    data: nouvelleConfig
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
     * Mettre à jour la configuration biométrique
     * PUT /api/biometrie/configuration
     */
    async mettreAJourConfiguration(req, res) {
        try {
            const configuration = await ConfigurationBiometriePharmacie.findOneAndUpdate(
                { pharmacie_id: req.user.pharmacie_id },
                { ...req.body, updated_date: new Date() },
                { new: true, upsert: true, runValidators: true }
            );

            res.json({
                success: true,
                message: 'Configuration mise à jour avec succès',
                data: configuration
            });

        } catch (error) {
            console.error('Erreur mise à jour configuration:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Tester la qualité des données biométriques
     * POST /api/biometrie/tester-qualite
     */
    async testerQualiteDonnees(req, res) {
        try {
            const { type_biometrie, donnees_test } = req.body;

            const resultatTest = await this.evaluerQualiteDonneesBiometriques(
                donnees_test,
                type_biometrie
            );

            res.json({
                success: true,
                message: 'Test de qualité effectué',
                data: {
                    type_biometrie,
                    score_qualite: resultatTest.score_qualite,
                    recommandations: resultatTest.recommandations,
                    details_evaluation: resultatTest.details
                }
            });

        } catch (error) {
            console.error('Erreur test qualité:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== SÉCURITÉ ET AUDIT ==========

    /**
     * Obtenir le rapport d'audit de sécurité
     * GET /api/biometrie/audit-securite
     */
    async obtenirRapportAuditSecurite(req, res) {
        try {
            const { periode = '30' } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            // Tentatives d'authentification suspectes
            const tentativesSuspectes = await HistoriqueAuthentificationBiometrique.find({
                pharmacie_id: req.user.pharmacie_id,
                date_authentification: { $gte: dateDebut },
                $or: [
                    { nombre_tentatives_consecutives: { $gte: 3 } },
                    { resultat_authentification: false, raison_echec: 'tentative_frauduleuse' }
                ]
            }).populate('utilisateur_id', 'nom prenom email');

            // Données biométriques compromises
            const donneesCompromises = await DonneesBiometriques.find({
                pharmacie_id: req.user.pharmacie_id,
                statut: 'compromis',
                updated_date: { $gte: dateDebut }
            });

            // Violations de politique de sécurité
            const violationsPolitique = await this.detecterViolationsPolitique(
                req.user.pharmacie_id,
                dateDebut
            );

            // Score de sécurité global
            const scoreSecurite = await this.calculerScoreSecurite(req.user.pharmacie_id);

            res.json({
                success: true,
                data: {
                    score_securite_global: scoreSecurite,
                    tentatives_suspectes: tentativesSuspectes,
                    donnees_compromises: donneesCompromises.length,
                    violations_politique: violationsPolitique,
                    recommandations_securite: this.genererRecommandationsSecurite(scoreSecurite),
                    periode_analyse: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur rapport audit:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Révoque un token d'authentification biométrique
     * POST /api/biometrie/revoquer-token
     */
    async revoquerToken(req, res) {
        try {
            const { token_authentification } = req.body;

            // Ajouter le token à une liste noire
            const tokenRevoque = await this.ajouterTokenListeNoire(token_authentification);

            res.json({
                success: true,
                message: 'Token révoqué avec succès',
                data: {
                    token_revoque: tokenRevoque,
                    date_revocation: new Date()
                }
            });

        } catch (error) {
            console.error('Erreur révocation token:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MÉTHODES UTILITAIRES ==========

    /**
     * Chiffrer les données biométriques
     */
    chiffrerDonneesBiometriques(donnees) {
        const cipher = crypto.createCipher('aes-256-cbc', process.env.BIOMETRIC_ENCRYPTION_KEY);
        let encrypted = cipher.update(JSON.stringify(donnees), 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return encrypted;
    }

    /**
     * Déchiffrer les données biométriques
     */
    dechiffrerDonneesBiometriques(donneesChiffrees) {
        const decipher = crypto.createDecipher('aes-256-cbc', process.env.BIOMETRIC_ENCRYPTION_KEY);
        let decrypted = decipher.update(donneesChiffrees, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return JSON.parse(decrypted);
    }

    /**
     * Générer un hash de vérification
     */
    genererHashVerification(donnees) {
        return crypto.createHash('sha256')
            .update(JSON.stringify(donnees))
            .digest('hex');
    }

    /**
     * Comparer les données biométriques
     */
    async comparerDonneesBiometriques(donneesTest, donneesEnregistrees, typeBiometrie) {
        // Simulation d'algorithme de comparaison biométrique
        // Dans la réalité, cela utiliserait des bibliothèques spécialisées
        const donneesDecryptees = this.dechiffrerDonneesBiometriques(donneesEnregistrees);
        
        // Simulation de score de similarité
        const scoreSimilarite = Math.random() * 100;
        
        return {
            score_similarite: scoreSimilarite,
            type_comparaison: typeBiometrie,
            duree_comparaison_ms: Math.floor(Math.random() * 500) + 100
        };
    }

    /**
     * Obtenir le seuil d'authentification pour un type de biométrie
     */
    obtenirSeuilAuthentification(typeBiometrie) {
        const seuils = {
            'empreinte_digitale': 85,
            'reconnaissance_faciale': 80,
            'iris': 90,
            'voix': 75,
            'signature': 70
        };
        return seuils[typeBiometrie] || 80;
    }

    /**
     * Générer un token d'authentification
     */
    genererTokenAuthentification(utilisateurId, typeBiometrie) {
        const payload = {
            utilisateur_id: utilisateurId,
            type_biometrie: typeBiometrie,
            timestamp: Date.now(),
            exp: Date.now() + (60 * 60 * 1000) // 1 heure
        };
        
        return crypto.createHash('sha256')
            .update(JSON.stringify(payload))
            .digest('hex');
    }

    /**
     * Enregistrer une tentative d'authentification
     */
    async enregistrerTentativeAuthentification(utilisateurId, typeBiometrie, succes, raison, pharmacieId, metadonnees) {
        const historique = new HistoriqueAuthentificationBiometrique({
            utilisateur_id: utilisateurId,
            pharmacie_id: pharmacieId,
            type_biometrie: typeBiometrie,
            resultat_authentification: succes,
            raison_echec: succes ? null : raison,
            metadonnees_authentification: metadonnees,
            duree_authentification_ms: Math.floor(Math.random() * 1000) + 200
        });

        await historique.save();
        return historique;
    }

    /**
     * Calculer les statistiques d'un utilisateur
     */
    async calculerStatistiquesUtilisateur(utilisateurId, pharmacieId) {
        const stats = await HistoriqueAuthentificationBiometrique.aggregate([
            {
                $match: {
                    utilisateur_id: mongoose.Types.ObjectId(utilisateurId),
                    pharmacie_id: mongoose.Types.ObjectId(pharmacieId)
                }
            },
            {
                $group: {
                    _id: null,
                    total_tentatives: { $sum: 1 },
                    tentatives_reussies: {
                        $sum: { $cond: ['$resultat_authentification', 1, 0] }
                    },
                    derniere_authentification: { $max: '$date_authentification' }
                }
            }
        ]);

        return stats[0] || {};
    }

    /**
     * Évaluer la qualité des données biométriques
     */
    async evaluerQualiteDonneesBiometriques(donnees, typeBiometrie) {
        // Simulation d'évaluation de qualité
        const scoreQualite = Math.floor(Math.random() * 40) + 60; // Entre 60 et 100
        
        const recommandations = [];
        if (scoreQualite < 70) {
            recommandations.push('Améliorer les conditions de capture');
        }
        if (scoreQualite < 80) {
            recommandations.push('Vérifier la propreté du capteur');
        }

        return {
            score_qualite: scoreQualite,
            recommandations,
            details: {
                resolution: 'OK',
                luminosite: scoreQualite > 75 ? 'OK' : 'Insuffisante',
                nettete: scoreQualite > 80 ? 'OK' : 'Floue'
            }
        };
    }

    /**
     * Détecter les violations de politique de sécurité
     */
    async detecterViolationsPolitique(pharmacieId, dateDebut) {
        // Simulation de détection de violations
        return [
            {
                type_violation: 'tentatives_multiples_echec',
                nombre_occurrences: Math.floor(Math.random() * 5),
                severite: 'moyenne'
            },
            {
                type_violation: 'acces_heures_anormales',
                nombre_occurrences: Math.floor(Math.random() * 3),
                severite: 'faible'
            }
        ];
    }

    /**
     * Calculer le score de sécurité global
     */
    async calculerScoreSecurite(pharmacieId) {
        // Simulation de calcul de score de sécurité
        return Math.floor(Math.random() * 20) + 80; // Entre 80 et 100
    }

    /**
     * Générer des recommandations de sécurité
     */
    genererRecommandationsSecurite(scoreSecurite) {
        const recommandations = [];
        
        if (scoreSecurite < 85) {
            recommandations.push('Renforcer la politique de mots de passe');
        }
        if (scoreSecurite < 90) {
            recommandations.push('Activer la double authentification');
        }
        if (scoreSecurite < 95) {
            recommandations.push('Mettre à jour les seuils de sécurité');
        }

        return recommandations;
    }

    /**
     * Ajouter un token à la liste noire
     */
    async ajouterTokenListeNoire(token) {
        // Dans une vraie implémentation, cela serait stocké en base ou en cache
        console.log(`Token ajouté à la liste noire: ${token}`);
        return true;
    }
}

export default new BiometrieController();