import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const CategorieSchema = new Schema({
    nom: {
        type: String,
        required: 'Le nom de la catégorie est requis',
        unique: true,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    couleur: {
        type: String,
        default: '#007bff',
        match: [/^#[0-9A-F]{6}$/i, 'Couleur hexadécimale invalide']
    },
    icone: {
        type: String,
        default: 'pill'
    },
    statut: {
        type: String,
        enum: ['active', 'inactive'],
        default: 'active'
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

CategorieSchema.index({ nom: 1 });
CategorieSchema.index({ statut: 1 });