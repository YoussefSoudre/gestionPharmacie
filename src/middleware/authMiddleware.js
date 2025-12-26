import { verifyToken } from '../utils/jwtUtils.js';
import mongoose from 'mongoose';
import { UtilisateurSchema } from '../models/utilisateurModel.js';
import { LogSchema } from '../models/logModel.js';

const Utilisateur = mongoose.model('Utilisateur', UtilisateurSchema);
const Log = mongoose.model('Log', LogSchema);

// Middleware d'authentification
export const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Token d\'accès requis'
        });
    }

    try {
        const decoded = verifyToken(token);
        const utilisateur = await Utilisateur.findById(decoded.id).select('-mot_de_passe');
        
        if (!utilisateur) {
            return res.status(401).json({
                success: false,
                message: 'Utilisateur non trouvé'
            });
        }

        if (utilisateur.statut !== 'actif') {
            return res.status(401).json({
                success: false,
                message: 'Compte utilisateur inactif'
            });
        }

        // Vérifier si le compte est verrouillé
        if (utilisateur.verrouille_jusqu && utilisateur.verrouille_jusqu > Date.now()) {
            return res.status(401).json({
                success: false,
                message: 'Compte temporairement verrouillé'
            });
        }

        req.user = utilisateur;
        next();
    } catch (error) {
        // Log de la tentative d'accès non autorisée
        await Log.creerLog(null, 'tentative_acces_non_autorise', 'Token invalide ou expiré', {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            error: { message: error.message },
            level: 'warn'
        });

        return res.status(403).json({
            success: false,
            message: 'Token invalide ou expiré'
        });
    }
};

// Middleware d'autorisation par rôle
export const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Authentification requise'
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: 'Accès non autorisé pour ce rôle'
            });
        }

        next();
    };
};

// Middleware pour vérifier l'appartenance à la pharmacie
export const checkPharmacieAccess = async (req, res, next) => {
    try {
        const pharmacieId = req.params.pharmacieId || req.body.pharmacie_id;
        
        if (!pharmacieId) {
            return res.status(400).json({
                success: false,
                message: 'ID de pharmacie requis'
            });
        }

        // Les admins ont accès à toutes les pharmacies
        if (req.user.role === 'admin') {
            return next();
        }

        // Pour les pharmaciens, vérifier qu'ils sont propriétaires de la pharmacie
        if (req.user.role === 'pharmacien') {
            const { PharmacieSchema } = await import('../models/pharmacieModel.js');
            const Pharmacie = mongoose.model('Pharmacie', PharmacieSchema);
            
            const pharmacie = await Pharmacie.findById(pharmacieId);
            
            if (!pharmacie) {
                return res.status(404).json({
                    success: false,
                    message: 'Pharmacie non trouvée'
                });
            }

            if (pharmacie.proprietaire_id.toString() !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé à cette pharmacie'
                });
            }
        }

        next();
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Erreur lors de la vérification des droits d\'accès'
        });
    }
};

// Middleware optionnel d'authentification (pour les endpoints publics avec fonctionnalités étendues si connecté)
export const optionalAuth = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        req.user = null;
        return next();
    }

    try {
        const decoded = verifyToken(token);
        const utilisateur = await Utilisateur.findById(decoded.id).select('-mot_de_passe');
        
        if (utilisateur && utilisateur.statut === 'actif') {
            req.user = utilisateur;
        } else {
            req.user = null;
        }
    } catch (error) {
        req.user = null;
    }

    next();
};