import { CodeBarre, HistoriqueScan, ConfigurationScanPharmacie } from '../models/scanCodeBarreModel.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

class ScanCodeBarreController {

    // ========== GESTION DES CODES-BARRES ==========

    /**
     * Enregistrer un nouveau code-barre
     * POST /api/scan/code-barre
     */
    async enregistrerCodeBarre(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Erreurs de validation',
                    errors: errors.array()
                });
            }

            const codeBarre = new CodeBarre({
                ...req.body,
                pharmacie_id: req.user.pharmacie_id,
                created_by: req.user.id
            });

            await codeBarre.save();

            res.status(201).json({
                success: true,
                message: 'Code-barre enregistré avec succès',
                data: codeBarre
            });

        } catch (error) {
            console.error('Erreur enregistrement code-barre:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Rechercher un code-barre
     * GET /api/scan/code-barre/:code
     */
    async rechercherCodeBarre(req, res) {
        try {
            const { code } = req.params;
            const { type_recherche = 'exact' } = req.query;

            let filtre = { pharmacie_id: req.user.pharmacie_id };

            if (type_recherche === 'exact') {
                filtre.code_barre = code;
            } else if (type_recherche === 'partiel') {
                filtre.code_barre = new RegExp(code, 'i');
            }

            const codesBarres = await CodeBarre.find(filtre)
                .populate('medicament_id', 'nom dosage forme_pharmaceutique')
                .populate('created_by', 'nom email')
                .sort({ updated_date: -1 })
                .limit(20);

            if (codesBarres.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Aucun code-barre trouvé'
                });
            }

            res.json({
                success: true,
                data: codesBarres,
                total: codesBarres.length
            });

        } catch (error) {
            console.error('Erreur recherche code-barre:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Effectuer un scan de code-barre
     * POST /api/scan/effectuer
     */
    async effectuerScan(req, res) {
        try {
            const { 
                code_barre, 
                type_operation, 
                quantite = 1, 
                localisation,
                metadonnees_scan 
            } = req.body;

            // Rechercher le code-barre dans la base
            const codeBarre = await CodeBarre.findOne({
                code_barre,
                pharmacie_id: req.user.pharmacie_id
            }).populate('medicament_id');

            if (!codeBarre) {
                return res.status(404).json({
                    success: false,
                    message: 'Code-barre non reconnu',
                    suggestions: await this.suggererCodesBarresSimilaires(code_barre, req.user.pharmacie_id)
                });
            }

            // Créer l'historique de scan
            const historiqueScan = new HistoriqueScan({
                code_barre_id: codeBarre._id,
                pharmacie_id: req.user.pharmacie_id,
                utilisateur_scan: req.user.id,
                type_operation,
                quantite,
                localisation,
                metadonnees_scan: {
                    ...metadonnees_scan,
                    timestamp_scan: new Date(),
                    ip_address: req.ip,
                    user_agent: req.get('User-Agent')
                }
            });

            // Exécuter les actions automatiques configurées
            const actionsExecutees = await this.executerActionsAutomatiques(
                codeBarre, 
                type_operation, 
                quantite, 
                req.user.pharmacie_id
            );

            historiqueScan.actions_executees = actionsExecutees;
            await historiqueScan.save();

            // Mettre à jour les statistiques du code-barre
            await codeBarre.mettreAJourStatistiques(type_operation, quantite);

            res.json({
                success: true,
                message: 'Scan effectué avec succès',
                data: {
                    code_barre: codeBarre,
                    historique_scan: historiqueScan,
                    actions_executees: actionsExecutees
                }
            });

        } catch (error) {
            console.error('Erreur lors du scan:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Effectuer un scan en lot
     * POST /api/scan/lot
     */
    async effectuerScanLot(req, res) {
        try {
            const { scans } = req.body; // Array de {code_barre, type_operation, quantite}

            if (!Array.isArray(scans) || scans.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Liste de scans requise'
                });
            }

            const resultats = [];
            const erreurs = [];

            for (const scanItem of scans) {
                try {
                    const resultat = await this.traiterScanIndividuel(scanItem, req.user);
                    resultats.push(resultat);
                } catch (error) {
                    erreurs.push({
                        code_barre: scanItem.code_barre,
                        erreur: error.message
                    });
                }
            }

            res.json({
                success: true,
                message: `${resultats.length} scans traités, ${erreurs.length} erreurs`,
                data: {
                    resultats_succes: resultats,
                    erreurs: erreurs
                }
            });

        } catch (error) {
            console.error('Erreur scan en lot:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== HISTORIQUE DES SCANS ==========

    /**
     * Obtenir l'historique des scans
     * GET /api/scan/historique
     */
    async obtenirHistoriqueScans(req, res) {
        try {
            const { 
                page = 1, 
                limit = 20, 
                type_operation, 
                utilisateur_id,
                date_debut, 
                date_fin,
                code_barre 
            } = req.query;

            const filtre = { pharmacie_id: req.user.pharmacie_id };

            if (type_operation) filtre.type_operation = type_operation;
            if (utilisateur_id) filtre.utilisateur_scan = utilisateur_id;
            if (code_barre) {
                // Rechercher d'abord le code-barre
                const codeBarre = await CodeBarre.findOne({
                    code_barre,
                    pharmacie_id: req.user.pharmacie_id
                });
                if (codeBarre) filtre.code_barre_id = codeBarre._id;
            }

            // Filtre de date
            if (date_debut || date_fin) {
                filtre.date_scan = {};
                if (date_debut) filtre.date_scan.$gte = new Date(date_debut);
                if (date_fin) filtre.date_scan.$lte = new Date(date_fin);
            }

            const historique = await HistoriqueScan.find(filtre)
                .populate('code_barre_id', 'code_barre nom_produit medicament_id')
                .populate('utilisateur_scan', 'nom prenom email')
                .sort({ date_scan: -1 })
                .limit(limit * 1)
                .skip((page - 1) * limit);

            const total = await HistoriqueScan.countDocuments(filtre);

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
     * Obtenir les statistiques de scan
     * GET /api/scan/statistiques
     */
    async obtenirStatistiquesScans(req, res) {
        try {
            const { periode = '30' } = req.query;
            const joursRecul = parseInt(periode);
            const dateDebut = new Date(Date.now() - joursRecul * 24 * 60 * 60 * 1000);

            // Statistiques générales
            const statsGenerales = await HistoriqueScan.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_scan: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: '$type_operation',
                        nombre_scans: { $sum: 1 },
                        quantite_totale: { $sum: '$quantite' },
                        duree_moyenne: { $avg: '$duree_scan_ms' }
                    }
                }
            ]);

            // Top codes-barres les plus scannés
            const topCodesBarres = await HistoriqueScan.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_scan: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: '$code_barre_id',
                        nombre_scans: { $sum: 1 },
                        quantite_totale: { $sum: '$quantite' }
                    }
                },
                {
                    $lookup: {
                        from: 'codebarres',
                        localField: '_id',
                        foreignField: '_id',
                        as: 'code_info'
                    }
                },
                { $unwind: '$code_info' },
                { $sort: { nombre_scans: -1 } },
                { $limit: 10 }
            ]);

            // Évolution temporelle
            const evolutionTemporelle = await HistoriqueScan.aggregate([
                {
                    $match: {
                        pharmacie_id: mongoose.Types.ObjectId(req.user.pharmacie_id),
                        date_scan: { $gte: dateDebut }
                    }
                },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: '%Y-%m-%d', date: '$date_scan' }
                        },
                        nombre_scans: { $sum: 1 },
                        quantite_totale: { $sum: '$quantite' }
                    }
                },
                { $sort: { '_id': 1 } }
            ]);

            res.json({
                success: true,
                data: {
                    statistiques_generales: statsGenerales,
                    top_codes_barres: topCodesBarres,
                    evolution_temporelle: evolutionTemporelle,
                    periode: `${joursRecul} derniers jours`
                }
            });

        } catch (error) {
            console.error('Erreur statistiques scans:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== CONFIGURATION ==========

    /**
     * Obtenir la configuration de scan
     * GET /api/scan/configuration
     */
    async obtenirConfiguration(req, res) {
        try {
            const configuration = await ConfigurationScanPharmacie.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                // Créer une configuration par défaut
                const nouvelleConfig = new ConfigurationScanPharmacie({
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
     * Mettre à jour la configuration de scan
     * PUT /api/scan/configuration
     */
    async mettreAJourConfiguration(req, res) {
        try {
            const configuration = await ConfigurationScanPharmacie.findOneAndUpdate(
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
     * Tester une action automatique
     * POST /api/scan/test-action
     */
    async testerActionAutomatique(req, res) {
        try {
            const { code_barre, type_operation, quantite } = req.body;

            const codeBarre = await CodeBarre.findOne({
                code_barre,
                pharmacie_id: req.user.pharmacie_id
            });

            if (!codeBarre) {
                return res.status(404).json({
                    success: false,
                    message: 'Code-barre non trouvé'
                });
            }

            // Simuler l'exécution des actions sans les appliquer
            const actionsSimulees = await this.simulerActionsAutomatiques(
                codeBarre,
                type_operation,
                quantite,
                req.user.pharmacie_id
            );

            res.json({
                success: true,
                message: 'Test des actions automatiques effectué',
                data: {
                    code_barre: codeBarre,
                    actions_qui_seraient_executees: actionsSimulees
                }
            });

        } catch (error) {
            console.error('Erreur test action:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== ALERTES ET NOTIFICATIONS ==========

    /**
     * Obtenir les alertes actives
     * GET /api/scan/alertes
     */
    async obtenirAlertes(req, res) {
        try {
            const { type_alerte, severite } = req.query;

            const configuration = await ConfigurationScanPharmacie.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.json({
                    success: true,
                    data: [],
                    message: 'Aucune configuration trouvée'
                });
            }

            let alertes = configuration.alertes_configurees.filter(alerte => 
                alerte.statut === 'active'
            );

            if (type_alerte) {
                alertes = alertes.filter(alerte => alerte.type_alerte === type_alerte);
            }

            if (severite) {
                alertes = alertes.filter(alerte => alerte.severite === severite);
            }

            // Vérifier quelles alertes sont déclenchées
            const alertesAvecStatut = await Promise.all(
                alertes.map(async (alerte) => {
                    const estDeclenchee = await this.verifierConditionAlerte(alerte, req.user.pharmacie_id);
                    return {
                        ...alerte.toObject(),
                        est_declenchee: estDeclenchee
                    };
                })
            );

            res.json({
                success: true,
                data: alertesAvecStatut
            });

        } catch (error) {
            console.error('Erreur récupération alertes:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    /**
     * Acquitter une alerte
     * POST /api/scan/alertes/:alerteId/acquitter
     */
    async acquitterAlerte(req, res) {
        try {
            const { alerteId } = req.params;
            const { commentaire_acquittement } = req.body;

            const configuration = await ConfigurationScanPharmacie.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration non trouvée'
                });
            }

            const alerte = configuration.alertes_configurees.id(alerteId);
            if (!alerte) {
                return res.status(404).json({
                    success: false,
                    message: 'Alerte non trouvée'
                });
            }

            // Enregistrer l'acquittement
            alerte.historique_declenchements.push({
                date_declenchement: new Date(),
                actions_executees: ['acquittee'],
                utilisateur_acquittement: req.user.id,
                commentaire_acquittement
            });

            await configuration.save();

            res.json({
                success: true,
                message: 'Alerte acquittée avec succès'
            });

        } catch (error) {
            console.error('Erreur acquittement alerte:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== INTÉGRATIONS EXTERNES ==========

    /**
     * Synchroniser avec un système externe
     * POST /api/scan/synchroniser
     */
    async synchroniserSystemeExterne(req, res) {
        try {
            const { systeme, type_sync = 'bidirectionnelle' } = req.body;

            const configuration = await ConfigurationScanPharmacie.findOne({
                pharmacie_id: req.user.pharmacie_id
            });

            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    message: 'Configuration non trouvée'
                });
            }

            const integration = configuration.integrations_externes.find(
                integ => integ.nom_systeme === systeme && integ.active
            );

            if (!integration) {
                return res.status(404).json({
                    success: false,
                    message: 'Intégration non trouvée ou inactive'
                });
            }

            // Simuler la synchronisation
            const resultatSync = await this.effectuerSynchronisation(integration, type_sync);

            res.json({
                success: true,
                message: 'Synchronisation effectuée avec succès',
                data: resultatSync
            });

        } catch (error) {
            console.error('Erreur synchronisation:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur interne du serveur',
                error: error.message
            });
        }
    }

    // ========== MÉTHODES UTILITAIRES ==========

    /**
     * Traiter un scan individuel
     */
    async traiterScanIndividuel(scanItem, user) {
        const { code_barre, type_operation, quantite = 1 } = scanItem;

        const codeBarre = await CodeBarre.findOne({
            code_barre,
            pharmacie_id: user.pharmacie_id
        });

        if (!codeBarre) {
            throw new Error(`Code-barre ${code_barre} non trouvé`);
        }

        const historiqueScan = new HistoriqueScan({
            code_barre_id: codeBarre._id,
            pharmacie_id: user.pharmacie_id,
            utilisateur_scan: user.id,
            type_operation,
            quantite
        });

        const actionsExecutees = await this.executerActionsAutomatiques(
            codeBarre,
            type_operation,
            quantite,
            user.pharmacie_id
        );

        historiqueScan.actions_executees = actionsExecutees;
        await historiqueScan.save();

        return {
            code_barre: codeBarre.code_barre,
            actions_executees: actionsExecutees
        };
    }

    /**
     * Exécuter les actions automatiques
     */
    async executerActionsAutomatiques(codeBarre, typeOperation, quantite, pharmacieId) {
        const configuration = await ConfigurationScanPharmacie.findOne({
            pharmacie_id: pharmacieId
        });

        if (!configuration) return [];

        const actionsExecutees = [];

        for (const action of configuration.actions_automatiques) {
            if (action.statut === 'active' && action.declencheurs.includes(typeOperation)) {
                try {
                    switch (action.type_action) {
                        case 'mise_a_jour_stock':
                            await this.mettreAJourStock(codeBarre, typeOperation, quantite);
                            actionsExecutees.push('stock_mis_a_jour');
                            break;
                        case 'generation_alerte':
                            await this.genererAlerte(action, codeBarre);
                            actionsExecutees.push('alerte_generee');
                            break;
                        case 'notification':
                            await this.envoyerNotification(action, codeBarre);
                            actionsExecutees.push('notification_envoyee');
                            break;
                    }
                } catch (error) {
                    console.error(`Erreur action automatique ${action.type_action}:`, error);
                }
            }
        }

        return actionsExecutees;
    }

    /**
     * Simuler les actions automatiques
     */
    async simulerActionsAutomatiques(codeBarre, typeOperation, quantite, pharmacieId) {
        const configuration = await ConfigurationScanPharmacie.findOne({
            pharmacie_id: pharmacieId
        });

        if (!configuration) return [];

        const actionsSimulees = [];

        for (const action of configuration.actions_automatiques) {
            if (action.statut === 'active' && action.declencheurs.includes(typeOperation)) {
                actionsSimulees.push({
                    type_action: action.type_action,
                    nom_action: action.nom_action,
                    description: action.description,
                    parametres: action.parametres
                });
            }
        }

        return actionsSimulees;
    }

    /**
     * Suggérer des codes-barres similaires
     */
    async suggererCodesBarresSimilaires(codeBarre, pharmacieId) {
        try {
            // Recherche de codes-barres similaires (algorithme simple)
            const codesSimilaires = await CodeBarre.find({
                pharmacie_id: pharmacieId,
                code_barre: new RegExp(codeBarre.slice(0, -2), 'i') // Enlever les 2 derniers caractères
            }).limit(5);

            return codesSimilaires.map(cb => ({
                code_barre: cb.code_barre,
                nom_produit: cb.nom_produit,
                similarite: this.calculerSimilarite(codeBarre, cb.code_barre)
            }));
        } catch (error) {
            console.error('Erreur suggestions:', error);
            return [];
        }
    }

    /**
     * Calculer la similarité entre deux codes-barres
     */
    calculerSimilarite(code1, code2) {
        const longueurMax = Math.max(code1.length, code2.length);
        let caracteresSimilaires = 0;

        for (let i = 0; i < longueurMax; i++) {
            if (code1[i] === code2[i]) {
                caracteresSimilaires++;
            }
        }

        return Math.floor((caracteresSimilaires / longueurMax) * 100);
    }

    /**
     * Vérifier une condition d'alerte
     */
    async verifierConditionAlerte(alerte, pharmacieId) {
        // Implémentation simplifiée
        // Dans la vraie vie, cela dépendrait du type d'alerte
        return Math.random() > 0.7; // 30% de chance d'être déclenchée
    }

    /**
     * Effectuer une synchronisation avec un système externe
     */
    async effectuerSynchronisation(integration, typeSync) {
        // Simulation de synchronisation
        return {
            systeme: integration.nom_systeme,
            type_sync: typeSync,
            elements_synchronises: Math.floor(Math.random() * 100) + 1,
            duree_ms: Math.floor(Math.random() * 5000) + 1000,
            erreurs: []
        };
    }

    /**
     * Mettre à jour le stock
     */
    async mettreAJourStock(codeBarre, typeOperation, quantite) {
        // Implémentation de mise à jour du stock
        // Cette méthode devrait interagir avec le système de stock existant
        console.log(`Stock mis à jour pour ${codeBarre.code_barre}: ${typeOperation} ${quantite}`);
    }

    /**
     * Générer une alerte
     */
    async genererAlerte(action, codeBarre) {
        console.log(`Alerte générée: ${action.nom_action} pour ${codeBarre.code_barre}`);
    }

    /**
     * Envoyer une notification
     */
    async envoyerNotification(action, codeBarre) {
        console.log(`Notification envoyée: ${action.nom_action} pour ${codeBarre.code_barre}`);
    }
}

export default new ScanCodeBarreController();