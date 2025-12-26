import PharmacieGarde from '../models/pharmacieGardeModel.js';
import Pharmacie from '../models/pharmacieModel.js';
import Log from '../models/logModel.js';
import { validationResult } from 'express-validator';

// ==================== GESTION DES GARDES ====================

// Créer une nouvelle garde
export const creerGarde = async (req, res) => {
    try {
        // Validation des erreurs
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Données invalides',
                errors: errors.array()
            });
        }

        const nouvelleGarde = new PharmacieGarde(req.body);
        
        // Ajouter l'utilisateur qui crée la garde
        if (!nouvelleGarde.assignation_automatique) {
            nouvelleGarde.assigne_par = req.user.id;
        }
        
        // Ajouter à l'historique
        nouvelleGarde.historique_modifications.push({
            modification_par: req.user.id,
            type_modification: 'creation',
            description: 'Garde créée'
        });

        const gardeSauvegardee = await nouvelleGarde.save();
        await gardeSauvegardee.populate('pharmacie_id');

        // Enregistrer dans les logs
        await new Log({
            utilisateur_id: req.user.id,
            action: 'CREATION_GARDE',
            details: `Garde créée pour la pharmacie ${gardeSauvegardee.pharmacie_id.nom}`,
            ip_address: req.ip
        }).save();

        res.status(201).json({
            success: true,
            message: 'Garde créée avec succès',
            data: gardeSauvegardee
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message || 'Erreur lors de la création de la garde'
        });
    }
};

// Obtenir toutes les gardes avec filtres
export const obtenirGardes = async (req, res) => {
    try {
        const {
            // Recherche textuelle
            q = '',
            
            // Filtres spécifiques
            zone = '',
            type_garde = '',
            statut = '',
            
            // Filtres temporels
            date_debut = '',
            date_fin = '',
            periode = '',
            actuelle_seulement = false,
            
            // Géolocalisation
            latitude,
            longitude,
            rayon = 10,
            
            // Pagination
            page = 1,
            limite = 20,
            
            // Tri
            tri = 'date_debut',
            ordre = 'asc',
            
            // Options avancées
            inclure_historique = false,
            inclure_statistiques = false
        } = req.query;

        // Construction de la requête MongoDB
        let query = {};
        let sort = {};

        // Gestion des périodes prédéfinies
        if (periode) {
            const maintenant = new Date();
            switch (periode) {
                case 'aujourdhui':
                    const debutJour = new Date(maintenant);
                    debutJour.setHours(0, 0, 0, 0);
                    const finJour = new Date(maintenant);
                    finJour.setHours(23, 59, 59, 999);
                    query.$or = [
                        { date_debut: { $gte: debutJour, $lte: finJour } },
                        { date_fin: { $gte: debutJour, $lte: finJour } },
                        { date_debut: { $lte: debutJour }, date_fin: { $gte: finJour } }
                    ];
                    break;
                case 'cette_semaine':
                    const debutSemaine = new Date(maintenant);
                    debutSemaine.setDate(maintenant.getDate() - maintenant.getDay());
                    debutSemaine.setHours(0, 0, 0, 0);
                    const finSemaine = new Date(debutSemaine);
                    finSemaine.setDate(debutSemaine.getDate() + 6);
                    finSemaine.setHours(23, 59, 59, 999);
                    query.date_debut = { $gte: debutSemaine, $lte: finSemaine };
                    break;
                case 'ce_mois':
                    const debutMois = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1);
                    const finMois = new Date(maintenant.getFullYear(), maintenant.getMonth() + 1, 0);
                    finMois.setHours(23, 59, 59, 999);
                    query.date_debut = { $gte: debutMois, $lte: finMois };
                    break;
                case 'prochaine_semaine':
                    const prochaineSeemaineDebut = new Date(maintenant);
                    prochaineSeemaineDebut.setDate(maintenant.getDate() + (7 - maintenant.getDay()));
                    prochaineSeemaineDebut.setHours(0, 0, 0, 0);
                    const prochaineSemaineFin = new Date(prochaineSeemaineDebut);
                    prochaineSemaineFin.setDate(prochaineSeemaineDebut.getDate() + 6);
                    prochaineSemaineFin.setHours(23, 59, 59, 999);
                    query.date_debut = { $gte: prochaineSeemaineDebut, $lte: prochaineSemaineFin };
                    break;
                case 'prochain_mois':
                    const prochainMoisDebut = new Date(maintenant.getFullYear(), maintenant.getMonth() + 1, 1);
                    const prochainMoisFin = new Date(maintenant.getFullYear(), maintenant.getMonth() + 2, 0);
                    prochainMoisFin.setHours(23, 59, 59, 999);
                    query.date_debut = { $gte: prochainMoisDebut, $lte: prochainMoisFin };
                    break;
            }
        } else {
            // Dates personnalisées
            if (date_debut && date_fin) {
                query.date_debut = {
                    $gte: new Date(date_debut),
                    $lte: new Date(date_fin)
                };
            } else if (date_debut) {
                query.date_debut = { $gte: new Date(date_debut) };
            } else if (date_fin) {
                query.date_debut = { $lte: new Date(date_fin) };
            }
        }

        // Filtre gardes actuelles seulement
        if (actuelle_seulement === 'true' || actuelle_seulement === true) {
            const maintenant = new Date();
            query.statut = 'active';
            query.date_debut = { $lte: maintenant };
            query.date_fin = { $gte: maintenant };
        }

        // Autres filtres
        if (zone) {
            query.zone_couverture = { $regex: zone, $options: 'i' };
        }
        if (type_garde) {
            query.type_garde = type_garde;
        }
        if (statut) {
            query.statut = statut;
        }

        // Pagination
        const pageNum = Math.max(1, parseInt(page));
        const limiteNum = Math.min(100, Math.max(1, parseInt(limite)));
        const skip = (pageNum - 1) * limiteNum;

        // Tri
        const sortDirection = ordre === 'desc' ? -1 : 1;
        switch (tri) {
            case 'priorite':
                sort.priorite = sortDirection;
                break;
            case 'zone':
                sort.zone_couverture = sortDirection;
                break;
            case 'created_date':
                sort.created_date = sortDirection;
                break;
            case 'distance':
                // Le tri par distance sera géré après la recherche géolocalisée
                break;
            default:
                sort.date_debut = sortDirection;
        }

        // Population des données
        const populateOptions = [
            {
                path: 'pharmacie_id',
                select: 'nom adresse ville telephone email latitude longitude rating_moyenne statut'
            },
            {
                path: 'assigne_par',
                select: 'nom email'
            }
        ];

        if (inclure_historique === 'true' || inclure_historique === true) {
            populateOptions.push({
                path: 'historique_modifications.modification_par',
                select: 'nom email'
            });
        }

        // Exécution de la requête principale
        let gardes = await PharmacieGarde.find(query)
            .sort(sort)
            .skip(skip)
            .limit(limiteNum)
            .populate(populateOptions)
            .lean();

        // Recherche textuelle si fournie
        if (q && gardes.length > 0) {
            gardes = gardes.filter(garde => {
                const searchText = q.toLowerCase();
                return (
                    garde.pharmacie_id.nom.toLowerCase().includes(searchText) ||
                    garde.zone_couverture.toLowerCase().includes(searchText) ||
                    garde.pharmacie_id.ville.toLowerCase().includes(searchText)
                );
            });
        }

        // Géolocalisation si coordonnées fournies
        if (latitude && longitude && gardes.length > 0) {
            const lat = parseFloat(latitude);
            const lng = parseFloat(longitude);
            const rayonKm = parseFloat(rayon);

            // Calculer la distance pour chaque garde
            gardes = gardes.map(garde => {
                if (garde.pharmacie_id.latitude && garde.pharmacie_id.longitude) {
                    const distance = calculerDistance(
                        lat, lng,
                        garde.pharmacie_id.latitude,
                        garde.pharmacie_id.longitude
                    );
                    return { ...garde, distance };
                }
                return { ...garde, distance: null };
            });

            // Filtrer par rayon
            gardes = gardes.filter(g => 
                g.distance === null || g.distance <= rayonKm
            );

            // Trier par distance si demandé
            if (tri === 'distance') {
                gardes.sort((a, b) => {
                    if (a.distance === null) return 1;
                    if (b.distance === null) return -1;
                    return sortDirection === 1 ? 
                        a.distance - b.distance : 
                        b.distance - a.distance;
                });
            }
        }

        // Compter le total (pour pagination)
        const total = await PharmacieGarde.countDocuments(query);
        const totalPages = Math.ceil(total / limiteNum);

        // Statistiques si demandées
        let statistiques = null;
        if (inclure_statistiques === 'true' || inclure_statistiques === true) {
            statistiques = await calculerStatistiquesGardes(query);
        }

        // Préparation de la réponse
        const response = {
            success: true,
            data: gardes,
            pagination: {
                page: pageNum,
                limite: limiteNum,
                total,
                pages: totalPages,
                has_next: pageNum < totalPages,
                has_prev: pageNum > 1
            },
            filtres_appliques: {
                recherche_textuelle: q || null,
                zone: zone || null,
                type_garde: type_garde || null,
                statut: statut || null,
                periode: periode || null,
                dates_personnalisees: date_debut && date_fin ? {
                    debut: date_debut,
                    fin: date_fin
                } : null,
                geolocalisation: latitude && longitude ? {
                    latitude: parseFloat(latitude),
                    longitude: parseFloat(longitude),
                    rayon: parseFloat(rayon)
                } : null,
                options: {
                    actuelle_seulement: actuelle_seulement === 'true' || actuelle_seulement === true,
                    inclure_historique: inclure_historique === 'true' || inclure_historique === true
                }
            }
        };

        if (statistiques) {
            response.statistiques = statistiques;
        }

        // Log de la recherche
        if (req.user) {
            await new Log({
                utilisateur_id: req.user._id,
                action: 'RECHERCHE_GARDES',
                details: `Recherche gardes: ${q || zone || 'tous'} - ${gardes.length} résultats`,
                ip_address: req.ip
            }).save();
        }

        res.json(response);

    } catch (error) {
        console.error('Erreur recherche gardes:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la recherche des pharmacies de garde',
            error: error.message
        });
    }
};

// Obtenir une garde spécifique
export const obtenirGarde = async (req, res) => {
    try {
        const garde = await PharmacieGarde.findById(req.params.id)
            .populate('pharmacie_id')
            .populate('assigne_par', 'nom email')
            .populate('pharmacies_remplacement.pharmacie_id', 'nom adresse telephone')
            .populate('historique_modifications.modification_par', 'nom email');

        if (!garde) {
            return res.status(404).json({
                success: false,
                message: 'Garde non trouvée'
            });
        }

        res.json({
            success: true,
            data: garde
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération de la garde'
        });
    }
};

// Mettre à jour une garde
export const mettreAJourGarde = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Données invalides',
                errors: errors.array()
            });
        }

        const garde = await PharmacieGarde.findById(req.params.id);
        if (!garde) {
            return res.status(404).json({
                success: false,
                message: 'Garde non trouvée'
            });
        }

        // Vérifier les permissions
        if (req.user.role !== 'admin' && garde.assigne_par?.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'Permission refusée'
            });
        }

        // Ajouter à l'historique
        garde.historique_modifications.push({
            modification_par: req.user.id,
            type_modification: 'modification',
            description: 'Garde modifiée'
        });

        Object.assign(garde, req.body);
        const gardeModifiee = await garde.save();
        await gardeModifiee.populate('pharmacie_id');

        // Enregistrer dans les logs
        await new Log({
            utilisateur_id: req.user.id,
            action: 'MODIFICATION_GARDE',
            details: `Garde modifiée pour la pharmacie ${gardeModifiee.pharmacie_id.nom}`,
            ip_address: req.ip
        }).save();

        res.json({
            success: true,
            message: 'Garde mise à jour avec succès',
            data: gardeModifiee
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message || 'Erreur lors de la mise à jour de la garde'
        });
    }
};

// Supprimer une garde
export const supprimerGarde = async (req, res) => {
    try {
        const garde = await PharmacieGarde.findById(req.params.id).populate('pharmacie_id');
        if (!garde) {
            return res.status(404).json({
                success: false,
                message: 'Garde non trouvée'
            });
        }

        // Vérifier les permissions
        if (req.user.role !== 'admin' && garde.assigne_par?.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'Permission refusée'
            });
        }

        await PharmacieGarde.findByIdAndDelete(req.params.id);

        // Enregistrer dans les logs
        await new Log({
            utilisateur_id: req.user.id,
            action: 'SUPPRESSION_GARDE',
            details: `Garde supprimée pour la pharmacie ${garde.pharmacie_id.nom}`,
            ip_address: req.ip
        }).save();

        res.json({
            success: true,
            message: 'Garde supprimée avec succès'
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la suppression de la garde'
        });
    }
};

// ==================== RECHERCHE DE PHARMACIES DE GARDE ====================

// Trouver les pharmacies de garde actuelles
export const trouverPharmaciesGardeActuelles = async (req, res) => {
    try {
        const { zone, latitude, longitude, rayon = 10 } = req.query;

        let query = {
            statut: 'active',
            date_debut: { $lte: new Date() },
            date_fin: { $gte: new Date() }
        };

        if (zone) {
            query.zone_couverture = new RegExp(zone, 'i');
        }

        let gardes = await PharmacieGarde.find(query)
            .populate({
                path: 'pharmacie_id',
                select: 'nom adresse ville telephone email latitude longitude horaires_ouverture'
            })
            .sort({ priorite: -1 });

        // Filtrer par géolocalisation si coordonnées fournies
        if (latitude && longitude && gardes.length > 0) {
            const lat = parseFloat(latitude);
            const lng = parseFloat(longitude);
            const rayonKm = parseFloat(rayon);

            gardes = gardes.filter(garde => {
                if (!garde.pharmacie_id.latitude || !garde.pharmacie_id.longitude) {
                    return true; // Inclure si pas de coordonnées
                }

                const distance = calculerDistance(
                    lat, lng,
                    garde.pharmacie_id.latitude,
                    garde.pharmacie_id.longitude
                );

                return distance <= rayonKm;
            });

            // Trier par distance
            gardes = gardes.map(garde => ({
                ...garde.toObject(),
                distance: garde.pharmacie_id.latitude && garde.pharmacie_id.longitude
                    ? calculerDistance(lat, lng, garde.pharmacie_id.latitude, garde.pharmacie_id.longitude)
                    : null
            })).sort((a, b) => (a.distance || Infinity) - (b.distance || Infinity));
        }

        res.json({
            success: true,
            data: gardes,
            total: gardes.length
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la recherche des pharmacies de garde'
        });
    }
};

// Trouver la prochaine pharmacie de garde
export const trouverProchainePharmacieGarde = async (req, res) => {
    try {
        const { zone } = req.query;

        if (!zone) {
            return res.status(400).json({
                success: false,
                message: 'La zone est requise'
            });
        }

        const prochaineGarde = await PharmacieGarde.trouverProchaineGarde(zone);

        if (!prochaineGarde) {
            return res.status(404).json({
                success: false,
                message: 'Aucune garde programmée trouvée pour cette zone'
            });
        }

        res.json({
            success: true,
            data: prochaineGarde
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la recherche de la prochaine garde'
        });
    }
};

// ==================== GESTION AUTOMATIQUE ====================

// Générer un planning automatique
export const genererPlanningAutomatique = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Données invalides',
                errors: errors.array()
            });
        }

        const { zone, date_debut, date_fin } = req.body;

        const planning = await PharmacieGarde.genererPlanningAutomatique(
            zone,
            new Date(date_debut),
            new Date(date_fin)
        );

        // Sauvegarder toutes les gardes
        const gardesSauvegardees = await PharmacieGarde.insertMany(planning);

        // Enregistrer dans les logs
        await new Log({
            utilisateur_id: req.user.id,
            action: 'GENERATION_PLANNING',
            details: `Planning automatique généré pour ${zone} : ${gardesSauvegardees.length} gardes créées`,
            ip_address: req.ip
        }).save();

        res.status(201).json({
            success: true,
            message: `Planning généré avec succès : ${gardesSauvegardees.length} gardes créées`,
            data: gardesSauvegardees
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message || 'Erreur lors de la génération du planning'
        });
    }
};

// Démarrer une garde
export const demarrerGarde = async (req, res) => {
    try {
        const garde = await PharmacieGarde.findById(req.params.id).populate('pharmacie_id');
        if (!garde) {
            return res.status(404).json({
                success: false,
                message: 'Garde non trouvée'
            });
        }

        await garde.demarrerGarde();

        // Enregistrer dans les logs
        await new Log({
            utilisateur_id: req.user.id,
            action: 'DEMARRAGE_GARDE',
            details: `Garde démarrée pour la pharmacie ${garde.pharmacie_id.nom}`,
            ip_address: req.ip
        }).save();

        res.json({
            success: true,
            message: 'Garde démarrée avec succès',
            data: garde
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors du démarrage de la garde'
        });
    }
};

// Terminer une garde
export const terminerGarde = async (req, res) => {
    try {
        const garde = await PharmacieGarde.findById(req.params.id).populate('pharmacie_id');
        if (!garde) {
            return res.status(404).json({
                success: false,
                message: 'Garde non trouvée'
            });
        }

        await garde.terminerGarde();

        // Enregistrer dans les logs
        await new Log({
            utilisateur_id: req.user.id,
            action: 'FIN_GARDE',
            details: `Garde terminée pour la pharmacie ${garde.pharmacie_id.nom}`,
            ip_address: req.ip
        }).save();

        res.json({
            success: true,
            message: 'Garde terminée avec succès',
            data: garde
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la fin de la garde'
        });
    }
};

// Annuler une garde
export const annulerGarde = async (req, res) => {
    try {
        const { raison } = req.body;
        
        if (!raison) {
            return res.status(400).json({
                success: false,
                message: 'La raison de l\'annulation est requise'
            });
        }

        const garde = await PharmacieGarde.findById(req.params.id).populate('pharmacie_id');
        if (!garde) {
            return res.status(404).json({
                success: false,
                message: 'Garde non trouvée'
            });
        }

        await garde.annulerGarde(raison, req.user.id);

        // Enregistrer dans les logs
        await new Log({
            utilisateur_id: req.user.id,
            action: 'ANNULATION_GARDE',
            details: `Garde annulée pour la pharmacie ${garde.pharmacie_id.nom} : ${raison}`,
            ip_address: req.ip
        }).save();

        res.json({
            success: true,
            message: 'Garde annulée avec succès',
            data: garde
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de l\'annulation de la garde'
        });
    }
};

// ==================== UTILITAIRES ====================

// Calculer la distance entre deux points (formule de Haversine)
// const calculerDistance = (lat1, lng1, lat2, lng2) => {
//     const R = 6371; // Rayon de la Terre en km
//     const dLat = (lat2 - lat1) * Math.PI / 180;
//     const dLng = (lng2 - lng1) * Math.PI / 180;
//     const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
//               Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
//               Math.sin(dLng / 2) * Math.sin(dLng / 2);
//     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
//     return R * c;
// };

// Obtenir les statistiques des gardes
export const obtenirStatistiques = async (req, res) => {
    try {
        const { zone, date_debut, date_fin } = req.query;

        let matchQuery = {};
        if (zone) matchQuery.zone_couverture = new RegExp(zone, 'i');
        if (date_debut && date_fin) {
            matchQuery.date_debut = {
                $gte: new Date(date_debut),
                $lte: new Date(date_fin)
            };
        }

        const statistiques = await PharmacieGarde.aggregate([
            { $match: matchQuery },
            {
                $group: {
                    _id: null,
                    total_gardes: { $sum: 1 },
                    gardes_actives: {
                        $sum: { $cond: [{ $eq: ['$statut', 'active'] }, 1, 0] }
                    },
                    gardes_programmees: {
                        $sum: { $cond: [{ $eq: ['$statut', 'programmee'] }, 1, 0] }
                    },
                    gardes_terminees: {
                        $sum: { $cond: [{ $eq: ['$statut', 'terminee'] }, 1, 0] }
                    },
                    gardes_annulees: {
                        $sum: { $cond: [{ $eq: ['$statut', 'annulee'] }, 1, 0] }
                    }
                }
            }
        ]);

        const stats = statistiques[0] || {
            total_gardes: 0,
            gardes_actives: 0,
            gardes_programmees: 0,
            gardes_terminees: 0,
            gardes_annulees: 0
        };

        res.json({
            success: true,
            data: stats
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération des statistiques'
        });
    }
};

// ==================== FONCTIONS UTILITAIRES ====================

// Calculer la distance entre deux points (formule de Haversine)
// const calculerDistance = (lat1, lng1, lat2, lng2) => {
//     const R = 6371; 
//     const dLat = (lat2 - lat1) * Math.PI / 180;
//     const dLng = (lng2 - lng1) * Math.PI / 180;
//     const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
//               Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
//               Math.sin(dLng / 2) * Math.sin(dLng / 2);
//     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
//     return R * c;
// };

// Calculer les statistiques des gardes
const calculerStatistiquesGardes = async (query) => {
    try {
        const [repartitionType, repartitionStatut, repartitionZone] = await Promise.all([
            // Répartition par type de garde
            PharmacieGarde.aggregate([
                { $match: query },
                { $group: { _id: '$type_garde', count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            
            // Répartition par statut
            PharmacieGarde.aggregate([
                { $match: query },
                { $group: { _id: '$statut', count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            
            // Répartition par zone
            PharmacieGarde.aggregate([
                { $match: query },
                { $group: { _id: '$zone_couverture', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ])
        ]);

        return {
            repartition_par_type: repartitionType.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            repartition_par_statut: repartitionStatut.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            zones_principales: repartitionZone.map(item => ({
                zone: item._id,
                count: item.count
            }))
        };
    } catch (error) {
        console.error('Erreur calcul statistiques gardes:', error);
        return null;
    }
};