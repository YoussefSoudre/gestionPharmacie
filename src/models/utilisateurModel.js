import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const Schema = mongoose.Schema;

export const UtilisateurSchema = new Schema({
    nom: {
        type: String,
        required: 'Le nom est requis',
        trim: true
    },
    prenom: {
        type: String,
        required: 'Le prénom est requis',
        trim: true
    },
    email: {
        type: String,
        required: 'L\'email est requis',
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Email invalide']
    },
    telephone: {
        type: String,
        required: 'Le téléphone est requis',
        trim: true
    },
    mot_de_passe: {
        type: String,
        required: 'Le mot de passe est requis',
        minlength: 6
    },
    role: {
        type: String,
        enum: ['admin', 'pharmacien', 'client', 'fournisseur'],
        default: 'client',
        required: 'Le rôle est requis'
    },
    statut: {
        type: String,
        enum: ['actif', 'inactif', 'suspendu'],
        default: 'actif'
    },
    tentatives_connexion: {
        type: Number,
        default: 0
    },
    verrouille_jusqu: {
        type: Date
    },
    derniere_connexion: {
        type: Date
    },
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    }
});

// Middleware pour hasher le mot de passe avant sauvegarde
UtilisateurSchema.pre('save', async function(next) {
    if (!this.isModified('mot_de_passe')) return next();
    
    try {
        const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_ROUNDS) || 12);
        this.mot_de_passe = await bcrypt.hash(this.mot_de_passe, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Méthode pour comparer les mots de passe
UtilisateurSchema.methods.comparePassword = async function(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.mot_de_passe);
};

// Méthode pour incrémenter les tentatives de connexion
UtilisateurSchema.methods.incLoginAttempts = function() {
    if (this.verrouille_jusqu && this.verrouille_jusqu < Date.now()) {
        return this.updateOne({
            $unset: { verrouille_jusqu: 1 },
            $set: { tentatives_connexion: 1 }
        });
    }
    
    const updates = { $inc: { tentatives_connexion: 1 } };
    const maxAttempts = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
    const lockoutTime = parseInt(process.env.LOCKOUT_TIME) || 15; // minutes
    
    if (this.tentatives_connexion + 1 >= maxAttempts && !this.verrouille_jusqu) {
        updates.$set = { verrouille_jusqu: Date.now() + lockoutTime * 60 * 1000 };
    }
    
    return this.updateOne(updates);
};

// Méthode pour réinitialiser les tentatives de connexion
UtilisateurSchema.methods.resetLoginAttempts = function() {
    return this.updateOne({
        $unset: { tentatives_connexion: 1, verrouille_jusqu: 1 },
        $set: { derniere_connexion: Date.now() }
    });
};

// Index email déjà créé par unique: true
UtilisateurSchema.index({ role: 1 });
UtilisateurSchema.index({ statut: 1 });