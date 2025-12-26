import mongoose from 'mongoose';
import { UtilisateurSchema } from '../models/utilisateurModel.js';
import { generateToken } from '../utils/jwtUtils.js';
import { LogSchema } from '../models/logModel.js';

const Utilisateur = mongoose.model('Utilisateur', UtilisateurSchema);
const Log = mongoose.model('Log', LogSchema);

// Inscription d'un nouvel utilisateur
export const inscription = async (req, res) => {
    try {
        const { nom, prenom, email, telephone, mot_de_passe, role } = req.body;

        // Vérifier si l'utilisateur existe déjà
        const existingUser = await Utilisateur.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'Un utilisateur avec cet email existe déjà'
            });
        }

        // Créer le nouvel utilisateur
        const nouvelUtilisateur = new Utilisateur({
            nom,
            prenom,
            email,
            telephone,
            mot_de_passe,
            role: role || 'client'
        });

        await nouvelUtilisateur.save();

        // Supprimer le mot de passe de la réponse
        const utilisateurResponse = nouvelUtilisateur.toObject();
        delete utilisateurResponse.mot_de_passe;

        // Générer le token
        const token = generateToken({
            id: nouvelUtilisateur._id,
            email: nouvelUtilisateur.email,
            role: nouvelUtilisateur.role
        });

        // Logger l'inscription
        await Log.creerLog(nouvelUtilisateur._id, 'creation', `Inscription d'un nouvel utilisateur: ${email}`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Utilisateur',
            entityId: nouvelUtilisateur._id
        });

        res.status(201).json({
            success: true,
            message: 'Utilisateur créé avec succès',
            data: {
                utilisateur: utilisateurResponse,
                token
            }
        });
    } catch (error) {
        console.error('Erreur lors de l\'inscription:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Connexion d'un utilisateur
export const connexion = async (req, res) => {
    try {
        const { email, mot_de_passe } = req.body;

        // Vérifier les champs requis
        if (!email || !mot_de_passe) {
            return res.status(400).json({
                success: false,
                message: 'Email et mot de passe requis'
            });
        }

        // Rechercher l'utilisateur
        const utilisateur = await Utilisateur.findOne({ email });
        if (!utilisateur) {
            await Log.creerLog(null, 'echec_connexion', `Tentative de connexion avec email inexistant: ${email}`, {
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                method: req.method,
                url: req.originalUrl,
                level: 'warn'
            });

            return res.status(401).json({
                success: false,
                message: 'Identifiants invalides'
            });
        }

        // Vérifier si le compte est verrouillé
        if (utilisateur.verrouille_jusqu && utilisateur.verrouille_jusqu > Date.now()) {
            const tempsRestant = Math.ceil((utilisateur.verrouille_jusqu - Date.now()) / (1000 * 60));
            return res.status(401).json({
                success: false,
                message: `Compte verrouillé. Réessayez dans ${tempsRestant} minute(s)`
            });
        }

        // Vérifier le mot de passe
        const motDePasseValide = await utilisateur.comparePassword(mot_de_passe);
        if (!motDePasseValide) {
            // Incrémenter les tentatives de connexion
            await utilisateur.incLoginAttempts();
            
            await Log.creerLog(utilisateur._id, 'echec_connexion', `Tentative de connexion avec mot de passe incorrect`, {
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                method: req.method,
                url: req.originalUrl,
                level: 'warn'
            });

            return res.status(401).json({
                success: false,
                message: 'Identifiants invalides'
            });
        }

        // Vérifier le statut du compte
        if (utilisateur.statut !== 'actif') {
            return res.status(401).json({
                success: false,
                message: 'Compte inactif ou suspendu'
            });
        }

        // Réinitialiser les tentatives de connexion et mettre à jour la dernière connexion
        await utilisateur.resetLoginAttempts();

        // Générer le token
        const token = generateToken({
            id: utilisateur._id,
            email: utilisateur.email,
            role: utilisateur.role
        });

        // Supprimer le mot de passe de la réponse
        const utilisateurResponse = utilisateur.toObject();
        delete utilisateurResponse.mot_de_passe;

        // Logger la connexion réussie
        await Log.creerLog(utilisateur._id, 'connexion', `Connexion réussie`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            sessionId: req.sessionID
        });

        res.json({
            success: true,
            message: 'Connexion réussie',
            data: {
                utilisateur: utilisateurResponse,
                token
            }
        });
    } catch (error) {
        console.error('Erreur lors de la connexion:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Déconnexion d'un utilisateur
export const deconnexion = async (req, res) => {
    try {
        // Logger la déconnexion
        await Log.creerLog(req.user._id, 'deconnexion', `Déconnexion`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            sessionId: req.sessionID
        });

        res.json({
            success: true,
            message: 'Déconnexion réussie'
        });
    } catch (error) {
        console.error('Erreur lors de la déconnexion:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Obtenir le profil de l'utilisateur connecté
export const getProfile = async (req, res) => {
    try {
        const utilisateur = await Utilisateur.findById(req.user._id).select('-mot_de_passe');
        
        res.json({
            success: true,
            data: utilisateur
        });
    } catch (error) {
        console.error('Erreur lors de la récupération du profil:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Mettre à jour le profil de l'utilisateur connecté
export const updateProfile = async (req, res) => {
    try {
        const { nom, prenom, telephone } = req.body;
        
        const utilisateur = await Utilisateur.findByIdAndUpdate(
            req.user._id,
            { nom, prenom, telephone, updated_date: Date.now() },
            { new: true, runValidators: true }
        ).select('-mot_de_passe');

        // Logger la modification
        await Log.creerLog(req.user._id, 'modification', `Mise à jour du profil utilisateur`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Utilisateur',
            entityId: req.user._id
        });

        res.json({
            success: true,
            message: 'Profil mis à jour avec succès',
            data: utilisateur
        });
    } catch (error) {
        console.error('Erreur lors de la mise à jour du profil:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};

// Changer le mot de passe
export const changerMotDePasse = async (req, res) => {
    try {
        const { ancien_mot_de_passe, nouveau_mot_de_passe } = req.body;

        if (!ancien_mot_de_passe || !nouveau_mot_de_passe) {
            return res.status(400).json({
                success: false,
                message: 'Ancien et nouveau mot de passe requis'
            });
        }

        const utilisateur = await Utilisateur.findById(req.user._id);
        
        // Vérifier l'ancien mot de passe
        const ancienMotDePasseValide = await utilisateur.comparePassword(ancien_mot_de_passe);
        if (!ancienMotDePasseValide) {
            return res.status(400).json({
                success: false,
                message: 'Ancien mot de passe incorrect'
            });
        }

        // Mettre à jour le mot de passe
        utilisateur.mot_de_passe = nouveau_mot_de_passe;
        utilisateur.updated_date = Date.now();
        await utilisateur.save();

        // Logger le changement de mot de passe
        await Log.creerLog(req.user._id, 'modification', `Changement de mot de passe`, {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            method: req.method,
            url: req.originalUrl,
            entityType: 'Utilisateur',
            entityId: req.user._id
        });

        res.json({
            success: true,
            message: 'Mot de passe changé avec succès'
        });
    } catch (error) {
        console.error('Erreur lors du changement de mot de passe:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur',
            error: error.message
        });
    }
};