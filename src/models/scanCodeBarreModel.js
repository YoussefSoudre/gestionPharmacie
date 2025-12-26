import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les codes-barres des médicaments
const CodeBarreSchema = new Schema({
    // Code-barres principal
    code_barre: {
        type: String,
        required: 'Le code-barres est requis',
        unique: true,
        trim: true,
        index: true
    },
    
    // Type de code-barres
    type_code: {
        type: String,
        enum: ['EAN13', 'EAN8', 'UPC', 'CODE128', 'DATAMATRIX', 'QR_CODE'],
        default: 'EAN13'
    },
    
    // Référence du médicament
    medicament_id: {
        type: Schema.Types.ObjectId,
        ref: 'Medicament',
        required: 'L\'ID du médicament est requis'
    },
    
    // Informations du produit
    informations_produit: {
        nom_commercial: String,
        dci: String, // Dénomination Commune Internationale
        dosage: String,
        forme: String,
        fabricant: String,
        code_cip: String, // Code CIP (Code Identifiant de Présentation)
        code_acl: String, // Code ACL (Article Codifié Laboratoire)
        prix_public: Number,
        taux_remboursement: Number
    },
    
    // Codes-barres secondaires (codes internes, lots, etc.)
    codes_secondaires: [{
        code: String,
        type: {
            type: String,
            enum: ['interne', 'lot', 'fournisseur', 'pharmacie']
        },
        description: String
    }],
    
    // Configuration du scan
    configuration_scan: {
        scan_rapide_active: {
            type: Boolean,
            default: true
        },
        actions_automatiques: {
            mise_a_jour_stock: {
                type: Boolean,
                default: true
            },
            verification_expiration: {
                type: Boolean,
                default: true
            },
            calcul_rotation: {
                type: Boolean,
                default: true
            },
            notification_seuil: {
                type: Boolean,
                default: true
            }
        }
    },
    
    // Statistiques d'utilisation
    statistiques_scan: {
        nombre_scans_total: {
            type: Number,
            default: 0
        },
        dernier_scan: Date,
        scans_par_mois: {
            type: Number,
            default: 0
        },
        pharmacies_utilisatrices: [{
            pharmacie_id: {
                type: Schema.Types.ObjectId,
                ref: 'Pharmacie'
            },
            nombre_scans: Number,
            dernier_scan: Date
        }]
    },
    
    // Métadonnées
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    },
    created_by: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur'
    }
});

// Schéma pour l'historique des scans
const HistoriqueScanSchema = new Schema({
    // Informations du scan
    code_barre: {
        type: String,
        required: true,
        index: true
    },
    
    medicament_id: {
        type: Schema.Types.ObjectId,
        ref: 'Medicament',
        required: true
    },
    
    // Contexte du scan
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true
    },
    
    utilisateur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: true
    },
    
    // Type d'opération
    type_operation: {
        type: String,
        enum: [
            'entree_stock',      // Réception de marchandises
            'sortie_stock',      // Vente ou sortie
            'inventaire',        // Comptage d'inventaire
            'verification',      // Vérification simple
            'retour',           // Retour fournisseur/client
            'transfert',        // Transfert entre pharmacies
            'destruction',      // Destruction/péremption
            'controle_qualite'  // Contrôle qualité
        ],
        required: true
    },
    
    // Détails de l'opération
    details_operation: {
        quantite_scannee: {
            type: Number,
            default: 1
        },
        quantite_avant: Number,
        quantite_apres: Number,
        lot_numero: String,
        date_expiration: Date,
        fournisseur: String,
        prix_achat: Number,
        prix_vente: Number,
        emplacement: {
            rayon: String,
            etagere: String,
            position: String
        }
    },
    
    // Métadonnées du scan
    metadonnees_scan: {
        appareil_utilise: {
            type: String,
            enum: ['mobile', 'douchette', 'tablette', 'ordinateur']
        },
        localisation_gps: {
            latitude: Number,
            longitude: Number
        },
        duree_scan: Number, // en millisecondes
        qualite_scan: {
            type: String,
            enum: ['excellente', 'bonne', 'moyenne', 'faible']
        }
    },
    
    // Résultats et actions déclenchées
    resultats_scan: {
        scan_reussi: {
            type: Boolean,
            default: true
        },
        actions_declenchees: [{
            action: String,
            statut: {
                type: String,
                enum: ['reussie', 'echec', 'en_cours']
            },
            details: String
        }],
        alertes_generees: [{
            type_alerte: String,
            message: String,
            priorite: {
                type: String,
                enum: ['faible', 'moyenne', 'haute', 'critique']
            }
        }],
        erreurs: [{
            code_erreur: String,
            message: String,
            timestamp: {
                type: Date,
                default: Date.now
            }
        }]
    },
    
    // Horodatage
    timestamp_scan: {
        type: Date,
        default: Date.now,
        index: true
    }
});

// Schéma pour les configurations de scan par pharmacie
const ConfigurationScanPharmacieSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: true,
        unique: true
    },
    
    // Paramètres généraux
    parametres_generaux: {
        scan_audio_active: {
            type: Boolean,
            default: true
        },
        vibration_active: {
            type: Boolean,
            default: true
        },
        verification_automatique_expiration: {
            type: Boolean,
            default: true
        },
        seuil_alerte_expiration: {
            type: Number,
            default: 30 // jours
        },
        mise_a_jour_automatique_prix: {
            type: Boolean,
            default: false
        }
    },
    
    // Actions automatiques par type d'opération
    actions_automatiques: {
        entree_stock: {
            creer_stock_si_inexistant: {
                type: Boolean,
                default: true
            },
            mettre_a_jour_prix: {
                type: Boolean,
                default: true
            },
            verifier_coherence_lot: {
                type: Boolean,
                default: true
            }
        },
        sortie_stock: {
            verifier_disponibilite: {
                type: Boolean,
                default: true
            },
            mettre_a_jour_rotation: {
                type: Boolean,
                default: true
            },
            generer_alerte_seuil: {
                type: Boolean,
                default: true
            }
        },
        inventaire: {
            comparer_stock_theorique: {
                type: Boolean,
                default: true
            },
            generer_ecarts: {
                type: Boolean,
                default: true
            },
            proposer_ajustements: {
                type: Boolean,
                default: true
            }
        }
    },
    
    // Intégrations
    integrations: {
        balance_connectee: {
            active: {
                type: Boolean,
                default: false
            },
            modele: String,
            port_communication: String
        },
        imprimante_etiquettes: {
            active: {
                type: Boolean,
                default: false
            },
            modele: String,
            format_etiquette: String
        },
        systeme_gestion_pharmacie: {
            active: {
                type: Boolean,
                default: false
            },
            nom_systeme: String,
            api_endpoint: String
        }
    },
    
    // Utilisateurs autorisés
    utilisateurs_autorises: [{
        utilisateur_id: {
            type: Schema.Types.ObjectId,
            ref: 'Utilisateur'
        },
        permissions: [{
            operation: String,
            autorise: Boolean
        }],
        limite_quotidienne: Number
    }],
    
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    }
});

// Index pour optimiser les performances
CodeBarreSchema.index({ code_barre: 1 });
CodeBarreSchema.index({ medicament_id: 1 });
CodeBarreSchema.index({ 'informations_produit.code_cip': 1 });

HistoriqueScanSchema.index({ timestamp_scan: -1 });
HistoriqueScanSchema.index({ pharmacie_id: 1, timestamp_scan: -1 });
HistoriqueScanSchema.index({ utilisateur_id: 1, timestamp_scan: -1 });
HistoriqueScanSchema.index({ code_barre: 1, timestamp_scan: -1 });
HistoriqueScanSchema.index({ type_operation: 1, timestamp_scan: -1 });

ConfigurationScanPharmacieSchema.index({ pharmacie_id: 1 });

// Méthodes pour CodeBarre
CodeBarreSchema.methods.enregistrerScan = function(pharmacieId, utilisateurId) {
    this.statistiques_scan.nombre_scans_total += 1;
    this.statistiques_scan.dernier_scan = new Date();
    
    // Mettre à jour les statistiques par pharmacie
    let pharmacieStats = this.statistiques_scan.pharmacies_utilisatrices.find(
        p => p.pharmacie_id.toString() === pharmacieId.toString()
    );
    
    if (pharmacieStats) {
        pharmacieStats.nombre_scans += 1;
        pharmacieStats.dernier_scan = new Date();
    } else {
        this.statistiques_scan.pharmacies_utilisatrices.push({
            pharmacie_id: pharmacieId,
            nombre_scans: 1,
            dernier_scan: new Date()
        });
    }
    
    this.updated_date = new Date();
    return this.save();
};

// Méthodes pour HistoriqueScan
HistoriqueScanSchema.methods.declencherActions = async function() {
    const actions = [];
    
    switch (this.type_operation) {
        case 'entree_stock':
            actions.push({
                action: 'mise_a_jour_stock',
                statut: 'en_cours',
                details: `Ajout de ${this.details_operation.quantite_scannee} unités`
            });
            break;
            
        case 'sortie_stock':
            actions.push({
                action: 'reduction_stock',
                statut: 'en_cours',
                details: `Sortie de ${this.details_operation.quantite_scannee} unités`
            });
            break;
            
        case 'inventaire':
            actions.push({
                action: 'verification_inventaire',
                statut: 'en_cours',
                details: 'Comparaison avec stock théorique'
            });
            break;
    }
    
    this.resultats_scan.actions_declenchees = actions;
    return this.save();
};

HistoriqueScanSchema.methods.genererAlertes = async function() {
    const alertes = [];
    
    // Vérifier la date d'expiration
    if (this.details_operation.date_expiration) {
        const joursAvantExpiration = Math.floor(
            (this.details_operation.date_expiration - new Date()) / (1000 * 60 * 60 * 24)
        );
        
        if (joursAvantExpiration <= 30) {
            alertes.push({
                type_alerte: 'expiration_proche',
                message: `Produit expire dans ${joursAvantExpiration} jours`,
                priorite: joursAvantExpiration <= 7 ? 'haute' : 'moyenne'
            });
        }
    }
    
    // Vérifier les seuils de stock
    if (this.details_operation.quantite_apres !== undefined && this.details_operation.quantite_apres < 10) {
        alertes.push({
            type_alerte: 'stock_faible',
            message: `Stock faible: ${this.details_operation.quantite_apres} unités restantes`,
            priorite: this.details_operation.quantite_apres === 0 ? 'critique' : 'moyenne'
        });
    }
    
    this.resultats_scan.alertes_generees = alertes;
    return this.save();
};

// Méthodes statiques
CodeBarreSchema.statics.rechercherParCode = function(code) {
    return this.findOne({ code_barre: code })
        .populate('medicament_id')
        .exec();
};

HistoriqueScanSchema.statics.obtenirStatistiques = function(pharmacieId, dateDebut, dateFin) {
    return this.aggregate([
        {
            $match: {
                pharmacie_id: mongoose.Types.ObjectId(pharmacieId),
                timestamp_scan: {
                    $gte: dateDebut,
                    $lte: dateFin
                }
            }
        },
        {
            $group: {
                _id: {
                    type_operation: '$type_operation',
                    jour: {
                        $dateToString: {
                            format: '%Y-%m-%d',
                            date: '$timestamp_scan'
                        }
                    }
                },
                nombre_scans: { $sum: 1 },
                quantite_totale: { $sum: '$details_operation.quantite_scannee' }
            }
        },
        { $sort: { '_id.jour': 1 } }
    ]);
};

// Middleware pour mise à jour automatique
CodeBarreSchema.pre('save', function(next) {
    this.updated_date = new Date();
    next();
});

ConfigurationScanPharmacieSchema.pre('save', function(next) {
    this.updated_date = new Date();
    next();
});

export const CodeBarre = mongoose.model('CodeBarre', CodeBarreSchema);
export const HistoriqueScan = mongoose.model('HistoriqueScan', HistoriqueScanSchema);
export const ConfigurationScanPharmacie = mongoose.model('ConfigurationScanPharmacie', ConfigurationScanPharmacieSchema);

export { CodeBarreSchema, HistoriqueScanSchema, ConfigurationScanPharmacieSchema };