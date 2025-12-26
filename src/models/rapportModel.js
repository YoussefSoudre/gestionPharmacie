import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const RapportSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'La pharmacie est requise'
    },
    type_rapport: {
        type: String,
        enum: ['ventes', 'stock', 'commandes', 'financier', 'medicaments_expires', 'alertes', 'fournisseurs', 'clients'],
        required: 'Le type de rapport est requis'
    },
    titre: {
        type: String,
        required: 'Le titre est requis',
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    periode: {
        date_debut: {
            type: Date,
            required: 'La date de début est requise'
        },
        date_fin: {
            type: Date,
            required: 'La date de fin est requise'
        },
        type_periode: {
            type: String,
            enum: ['jour', 'semaine', 'mois', 'trimestre', 'semestre', 'annee', 'personnalisee'],
            default: 'personnalisee'
        }
    },
    donnees: {
        type: Schema.Types.Mixed,
        required: 'Les données du rapport sont requises'
    },
    statistiques: {
        total_ventes: Number,
        nombre_transactions: Number,
        chiffre_affaires: Number,
        benefices: Number,
        stock_total: Number,
        nombre_medicaments: Number,
        alertes_actives: Number,
        commandes_en_cours: Number
    },
    graphiques: [{
        type_graphique: {
            type: String,
            enum: ['ligne', 'barre', 'camembert', 'aire', 'histogramme']
        },
        titre: String,
        donnees: Schema.Types.Mixed,
        options: Schema.Types.Mixed
    }],
    format_export: {
        type: String,
        enum: ['pdf', 'excel', 'csv', 'json'],
        default: 'pdf'
    },
    statut: {
        type: String,
        enum: ['en_cours', 'termine', 'erreur'],
        default: 'en_cours'
    },
    fichier_url: {
        type: String,
        trim: true
    },
    taille_fichier: {
        type: Number,
        min: 0
    },
    genere_par: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'utilisateur générateur est requis'
    },
    date_generation: {
        type: Date,
        default: Date.now
    },
    duree_generation: {
        type: Number, // en millisecondes
        min: 0
    },
    parametres: {
        inclure_graphiques: {
            type: Boolean,
            default: true
        },
        inclure_details: {
            type: Boolean,
            default: true
        },
        grouper_par: String,
        filtres: Schema.Types.Mixed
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

// Méthode pour générer le rapport
RapportSchema.methods.genererRapport = async function() {
    try {
        this.statut = 'en_cours';
        this.date_generation = Date.now();
        const startTime = Date.now();
        
        // Logique de génération selon le type
        switch (this.type_rapport) {
            case 'ventes':
                await this.genererRapportVentes();
                break;
            case 'stock':
                await this.genererRapportStock();
                break;
            case 'commandes':
                await this.genererRapportCommandes();
                break;
            // ... autres types
        }
        
        this.duree_generation = Date.now() - startTime;
        this.statut = 'termine';
        return await this.save();
    } catch (error) {
        this.statut = 'erreur';
        await this.save();
        throw error;
    }
};

RapportSchema.index({ pharmacie_id: 1 });
RapportSchema.index({ type_rapport: 1 });
RapportSchema.index({ statut: 1 });
RapportSchema.index({ date_generation: -1 });
RapportSchema.index({ 'periode.date_debut': 1, 'periode.date_fin': 1 });