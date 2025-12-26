import mongoose from 'mongoose';
import { PharmacieSchema } from '../models/pharmacieModel.js';
import { LogSchema } from '../models/logModel.js';

const Pharmacie = mongoose.model('Pharmacie', PharmacieSchema);
const Log = mongoose.model('Log', LogSchema);

// Créer une nouvelle pharmacie
export const creerPharmacie = async (req, res) => {
    try {
        const nouvellePharmacie = new Pharmacie({
            ...req.body,
            proprietaire_id: req.user.role === 'admin' ? req.body.proprietaire_id : req.user._id
        });

        await nouvellePharmacie.save();

        // Logger la création
        await Log.creerLog(req.user._id, 'creation', `Création d'une nouvelle pharmacie: ${nouvellePharmacie.nom}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Pharmacie',
            entityId: nouvellePharmacie._id
        });

        res.status(201).json({
            success: true,
            message: 'Pharmacie créée avec succès',
            data: nouvellePharmacie
        });
    } catch (error) {
        console.error('Erreur lors de la création de la pharmacie:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir toutes les pharmacies avec recherche avancée
export const getPharmacies = async (req, res) => {
    try {
        const {
            // Pagination
            page = 1,
            limit = 10,
            
            // Recherche textuelle
            q = '',
            
            // Filtres géographiques
            ville = '',
            region = '',
            code_postal = '',
            
            // Filtres de qualité
            statut = '',
            services = '',
            rating_min = 0,
            
            // Options booléennes
            ouverte_maintenant = false,
            pmr_accessible = false,
            parking_gratuit = false,
            
            // Géolocalisation
            latitude,
            longitude,
            rayon = 10,
            
            // Tri
            tri = 'nom',
            ordre = 'asc',
            
            // Options avancées
            inclure_statistiques = false
        } = req.query;

        // Construction de la requête MongoDB
        let query = {};
        let sort = {};

        // Les non-admins ne voient que leurs pharmacies
        if (req.user && req.user.role !== 'admin') {
            query.proprietaire_id = req.user._id;
        }

        // Filtres textuels
        if (q) {
            query.$or = [
                { nom: { $regex: q, $options: 'i' } },
                { adresse: { $regex: q, $options: 'i' } },
                { telephone: { $regex: q, $options: 'i' } },
                { email: { $regex: q, $options: 'i' } }
            ];
        }

        // Filtres géographiques
        if (ville) {
            query.ville = { $regex: ville, $options: 'i' };
        }
        if (region) {
            query.region = { $regex: region, $options: 'i' };
        }
        if (code_postal) {
            query.code_postal = { $regex: code_postal, $options: 'i' };
        }

        // Filtres de statut
        if (statut) {
            query.statut = statut;
        }

        // Filtres de services
        if (services) {
            const servicesArray = services.split(',').map(s => s.trim());
            query.services_specialises = { $in: servicesArray };
        }

        // Filtre de rating
        if (rating_min > 0) {
            query.rating_moyenne = { $gte: parseFloat(rating_min) };
        }

        // Filtre accessibilité PMR
        if (pmr_accessible === 'true' || pmr_accessible === true) {
            query['accessibilite.pmr_accessible'] = true;
        }

        // Filtre parking gratuit
        if (parking_gratuit === 'true' || parking_gratuit === true) {
            query['informations_parking.parking_gratuit'] = true;
        }

        // Pagination
        const pageNum = Math.max(1, parseInt(page));
        const limiteNum = Math.min(100, Math.max(1, parseInt(limit)));
        const skip = (pageNum - 1) * limiteNum;

        // Tri
        const sortDirection = ordre === 'desc' ? -1 : 1;
        switch (tri) {
            case 'ville':
                sort.ville = sortDirection;
                break;
            case 'rating':
                sort.rating_moyenne = sortDirection;
                break;
            case 'created_date':
                sort.created_date = sortDirection;
                break;
            case 'distance':
                // Le tri par distance sera géré après la recherche géolocalisée
                break;
            default:
                sort.nom = sortDirection;
        }

        // Exécution de la requête principale
        let pharmacies = await Pharmacie.find(query)
            .sort(sort)
            .skip(skip)
            .limit(limiteNum)
            .populate('proprietaire_id', 'nom email telephone')
            .lean();

        // Géolocalisation si coordonnées fournies
        if (latitude && longitude && pharmacies.length > 0) {
            const lat = parseFloat(latitude);
            const lng = parseFloat(longitude);
            const rayonKm = parseFloat(rayon);

            // Calculer la distance pour chaque pharmacie
            pharmacies = pharmacies.map(pharmacie => {
                if (pharmacie.latitude && pharmacie.longitude) {
                    const distance = calculerDistance(
                        lat, lng,
                        pharmacie.latitude,
                        pharmacie.longitude
                    );
                    return { ...pharmacie, distance };
                }
                return { ...pharmacie, distance: null };
            });

            // Filtrer par rayon
            pharmacies = pharmacies.filter(p => 
                p.distance === null || p.distance <= rayonKm
            );

            // Trier par distance si demandé
            if (tri === 'distance') {
                pharmacies.sort((a, b) => {
                    if (a.distance === null) return 1;
                    if (b.distance === null) return -1;
                    return sortDirection === 1 ? 
                        a.distance - b.distance : 
                        b.distance - a.distance;
                });
            }
        }

        // Filtrer par horaires d'ouverture si demandé
        if (ouverte_maintenant === 'true' || ouverte_maintenant === true) {
            const maintenant = new Date();
            const jourSemaine = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][maintenant.getDay()];
            const heureActuelle = maintenant.getHours() * 100 + maintenant.getMinutes();

            pharmacies = pharmacies.filter(pharmacie => {
                if (!pharmacie.horaires_ouverture || !pharmacie.horaires_ouverture[jourSemaine]) {
                    return false;
                }
                
                const horaires = pharmacie.horaires_ouverture[jourSemaine];
                if (!horaires.ouverture || !horaires.fermeture) {
                    return false;
                }

                const ouverture = parseInt(horaires.ouverture.replace(':', ''));
                const fermeture = parseInt(horaires.fermeture.replace(':', ''));

                return heureActuelle >= ouverture && heureActuelle <= fermeture;
            });
        }

        // Compter le total (pour pagination)
        const total = await Pharmacie.countDocuments(query);
        const totalPages = Math.ceil(total / limiteNum);

        // Calcul des statistiques si demandé
        let statistiques = null;
        if (inclure_statistiques === 'true' || inclure_statistiques === true) {
            statistiques = await calculerStatistiquesPharmacies(query);
        }

        // Préparation de la réponse
        const response = {
            success: true,
            data: pharmacies,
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
                ville: ville || null,
                region: region || null,
                statut: statut || null,
                services: services ? services.split(',') : null,
                rating_minimum: rating_min > 0 ? rating_min : null,
                geolocalisation: latitude && longitude ? {
                    latitude: parseFloat(latitude),
                    longitude: parseFloat(longitude),
                    rayon: parseFloat(rayon)
                } : null,
                options: {
                    ouverte_maintenant: ouverte_maintenant === 'true' || ouverte_maintenant === true,
                    pmr_accessible: pmr_accessible === 'true' || pmr_accessible === true,
                    parking_gratuit: parking_gratuit === 'true' || parking_gratuit === true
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
                action: 'RECHERCHE_PHARMACIES',
                details: `Recherche pharmacies: ${q || 'tous'} - ${pharmacies.length} résultats`,
                ip_address: req.ip
            }).save();
        }

        res.json(response);

    } catch (error) {
        console.error('Erreur lors de la récupération des pharmacies:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir une pharmacie par ID
export const getPharmacieById = async (req, res) => {
    try {
        const pharmacie = await Pharmacie.findById(req.params.id)
            .populate('proprietaire_id', 'nom prenom email telephone');

        if (!pharmacie) {
            return res.status(404).json({
                success: false,
                message: 'Pharmacie non trouvée'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin' && pharmacie.proprietaire_id._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé à cette pharmacie'
            });
        }

        res.json({
            success: true,
            data: pharmacie
        });
    } catch (error) {
        console.error('Erreur lors de la récupération de la pharmacie:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Mettre à jour une pharmacie
export const updatePharmacie = async (req, res) => {
    try {
        const pharmacie = await Pharmacie.findById(req.params.id);

        if (!pharmacie) {
            return res.status(404).json({
                success: false,
                message: 'Pharmacie non trouvée'
            });
        }

        // Vérifier les droits d'accès
        if (req.user.role !== 'admin' && pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé à cette pharmacie'
            });
        }

        const anciennesDonnees = { ...pharmacie.toObject() };
        
        const pharmacieMiseAJour = await Pharmacie.findByIdAndUpdate(
            req.params.id,
            { ...req.body, updated_date: Date.now() },
            { new: true, runValidators: true }
        ).populate('proprietaire_id', 'nom prenom email');

        // Logger la modification
        await Log.creerLog(req.user._id, 'modification', `Mise à jour de la pharmacie: ${pharmacieMiseAJour.nom}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Pharmacie',
            entityId: req.params.id,
            beforeData: anciennesDonnees,
            afterData: pharmacieMiseAJour.toObject()
        });

        res.json({
            success: true,
            message: 'Pharmacie mise à jour avec succès',
            data: pharmacieMiseAJour
        });
    } catch (error) {
        console.error('Erreur lors de la mise à jour de la pharmacie:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Supprimer une pharmacie
export const supprimerPharmacie = async (req, res) => {
    try {
        const pharmacie = await Pharmacie.findById(req.params.id);

        if (!pharmacie) {
            return res.status(404).json({
                success: false,
                message: 'Pharmacie non trouvée'
            });
        }

        // Seuls les admins peuvent supprimer des pharmacies
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Seuls les administrateurs peuvent supprimer des pharmacies'
            });
        }

        await Pharmacie.findByIdAndDelete(req.params.id);

        // Logger la suppression
        await Log.creerLog(req.user._id, 'suppression', `Suppression de la pharmacie: ${pharmacie.nom}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Pharmacie',
            entityId: req.params.id,
            beforeData: pharmacie.toObject()
        });

        res.json({
            success: true,
            message: 'Pharmacie supprimée avec succès'
        });
    } catch (error) {
        console.error('Erreur lors de la suppression de la pharmacie:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Rechercher des pharmacies par localisation
export const rechercherPharmaciesParLocalisation = async (req, res) => {
    try {
        const { latitude, longitude, rayon = 10 } = req.query; // rayon en km

        if (!latitude || !longitude) {
            return res.status(400).json({
                success: false,
                message: 'Latitude et longitude requises'
            });
        }

        // Recherche géospatiale (simplifiée - en production, utiliser des index géospatiaux)
        const pharmacies = await Pharmacie.find({
            statut: 'active',
            latitude: { $exists: true },
            longitude: { $exists: true }
        }).populate('proprietaire_id', 'nom prenom');

        // Calculer la distance (formule simplifiée)
        const pharmaciesProches = pharmacies.filter(pharmacie => {
            const distance = calculerDistance(
                parseFloat(latitude), 
                parseFloat(longitude),
                pharmacie.latitude, 
                pharmacie.longitude
            );
            return distance <= parseFloat(rayon);
        }).map(pharmacie => {
            const distance = calculerDistance(
                parseFloat(latitude), 
                parseFloat(longitude),
                pharmacie.latitude, 
                pharmacie.longitude
            );
            return {
                ...pharmacie.toObject(),
                distance: Math.round(distance * 100) / 100 // Arrondir à 2 décimales
            };
        }).sort((a, b) => a.distance - b.distance);

        res.json({
            success: true,
            data: {
                pharmacies: pharmaciesProches,
                total: pharmaciesProches.length
            }
        });
    } catch (error) {
        console.error('Erreur lors de la recherche par localisation:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Fonction utilitaire pour calculer la distance entre deux points
const calculerDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Rayon de la Terre en km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
};

const deg2rad = (deg) => {
    return deg * (Math.PI/180);
};

// Calculer les statistiques des pharmacies
const calculerStatistiquesPharmacies = async (query) => {
    try {
        const [repartitionVille, ratingStats, servicesStats] = await Promise.all([
            // Répartition par ville
            Pharmacie.aggregate([
                { $match: query },
                { $group: { _id: '$ville', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]),
            
            // Statistiques de rating
            Pharmacie.aggregate([
                { $match: query },
                {
                    $group: {
                        _id: null,
                        rating_moyen: { $avg: '$rating_moyenne' },
                        rating_min: { $min: '$rating_moyenne' },
                        rating_max: { $max: '$rating_moyenne' },
                        total_avis: { $sum: '$nombre_avis' }
                    }
                }
            ]),
            
            // Services les plus populaires
            Pharmacie.aggregate([
                { $match: query },
                { $unwind: '$services_specialises' },
                { $group: { _id: '$services_specialises', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ])
        ]);

        return {
            repartition_par_ville: repartitionVille.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            rating: ratingStats[0] || { rating_moyen: 0, rating_min: 0, rating_max: 0, total_avis: 0 },
            services_populaires: servicesStats.map(item => ({
                service: item._id,
                count: item.count
            }))
        };
    } catch (error) {
        console.error('Erreur calcul statistiques pharmacies:', error);
        return null;
    }
};