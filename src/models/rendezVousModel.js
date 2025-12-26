import mongoose from 'mongoose';

const { Schema } = mongoose;

// Schéma pour les créneaux de disponibilité
const CreneauDisponibiliteSchema = new Schema({
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'L\'ID de la pharmacie est requis'
    },
    
    professionnel_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'ID du professionnel est requis'
    },
    
    // Configuration du créneau
    jour_semaine: {
        type: String,
        enum: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
        required: true
    },
    
    heure_debut: {
        type: String,
        required: 'L\'heure de début est requise',
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Format d\'heure invalide (HH:MM)']
    },
    
    heure_fin: {
        type: String,
        required: 'L\'heure de fin est requise',
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Format d\'heure invalide (HH:MM)']
    },
    
    duree_rendez_vous: {
        type: Number,
        default: 30, // en minutes
        min: 15,
        max: 120
    },
    
    // Types de services proposés
    services_proposes: [{
        nom: {
            type: String,
            required: true
        },
        duree: {
            type: Number,
            required: true // en minutes
        },
        tarif: Number,
        description: String
    }],
    
    // Paramètres d'availability
    actif: {
        type: Boolean,
        default: true
    },
    
    date_debut_validite: {
        type: Date,
        default: Date.now
    },
    
    date_fin_validite: Date,
    
    // Exceptions (jours où le créneau n'est pas disponible)
    exceptions: [{
        date: Date,
        raison: String,
        toute_journee: {
            type: Boolean,
            default: true
        },
        heure_debut_exception: String,
        heure_fin_exception: String
    }],
    
    created_date: {
        type: Date,
        default: Date.now
    }
});

// Schéma pour les rendez-vous
const RendezVousSchema = new Schema({
    // Informations du client
    client_id: {
        type: Schema.Types.ObjectId,
        ref: 'ClientDetaille',
        required: 'L\'ID du client est requis'
    },
    
    // Informations de la pharmacie et du professionnel
    pharmacie_id: {
        type: Schema.Types.ObjectId,
        ref: 'Pharmacie',
        required: 'L\'ID de la pharmacie est requis'
    },
    
    professionnel_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'ID du professionnel est requis'
    },
    
    // Détails du rendez-vous
    date_rendez_vous: {
        type: Date,
        required: 'La date du rendez-vous est requise'
    },
    
    heure_debut: {
        type: String,
        required: 'L\'heure de début est requise',
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Format d\'heure invalide (HH:MM)']
    },
    
    heure_fin: {
        type: String,
        required: 'L\'heure de fin est requise',
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Format d\'heure invalide (HH:MM)']
    },
    
    duree_prevue: {
        type: Number,
        required: true // en minutes
    },
    
    // Type de service
    service: {
        nom: {
            type: String,
            required: 'Le nom du service est requis'
        },
        description: String,
        tarif: Number
    },
    
    // Motif et description
    motif_rendez_vous: {
        type: String,
        required: 'Le motif est requis'
    },
    
    description_detaillee: String,
    
    // Priorité et urgence
    priorite: {
        type: String,
        enum: ['normale', 'elevee', 'urgente'],
        default: 'normale'
    },
    
    // Statut du rendez-vous
    statut: {
        type: String,
        enum: [
            'programme',      // Rendez-vous programmé
            'confirme',       // Confirmé par le professionnel
            'en_cours',       // En cours de consultation
            'termine',        // Terminé avec succès
            'annule_client',  // Annulé par le client
            'annule_pharmacie', // Annulé par la pharmacie
            'reporte',        // Reporté
            'non_presente'    // Client non présenté
        ],
        default: 'programme'
    },
    
    // Informations de contact du client pour ce RDV
    contact_client: {
        telephone: String,
        email: String,
        preferences_rappel: {
            sms: {
                type: Boolean,
                default: true
            },
            email: {
                type: Boolean,
                default: false
            },
            delai_rappel_heures: {
                type: Number,
                default: 24
            }
        }
    },
    
    // Historique des modifications
    historique_modifications: [{
        date: {
            type: Date,
            default: Date.now
        },
        action: {
            type: String,
            enum: ['creation', 'modification', 'confirmation', 'annulation', 'report', 'completion']
        },
        ancien_statut: String,
        nouveau_statut: String,
        modifie_par: {
            type: Schema.Types.ObjectId,
            ref: 'Utilisateur'
        },
        commentaire: String
    }],
    
    // Rappels envoyés
    rappels_envoyes: [{
        date_envoi: {
            type: Date,
            default: Date.now
        },
        type_rappel: {
            type: String,
            enum: ['sms', 'email', 'appel']
        },
        statut_envoi: {
            type: String,
            enum: ['envoye', 'echec', 'reporte']
        },
        contenu: String
    }],
    
    // Informations post-consultation
    consultation: {
        heure_debut_effective: String,
        heure_fin_effective: String,
        duree_effective: Number,
        notes_consultation: String,
        prescriptions: [{
            medicament_id: {
                type: Schema.Types.ObjectId,
                ref: 'Medicament'
            },
            nom_medicament: String,
            posologie: String,
            duree: String
        }],
        conseils_donnes: String,
        prochain_rdv_suggere: Date,
        satisfaction_client: {
            type: Number,
            min: 1,
            max: 5
        }
    },
    
    // Informations de facturation
    facturation: {
        montant_prevu: Number,
        montant_facture: Number,
        mode_paiement: {
            type: String,
            enum: ['especes', 'carte', 'cheque', 'virement', 'mutuelle']
        },
        statut_paiement: {
            type: String,
            enum: ['non_facture', 'facture', 'paye', 'impaye'],
            default: 'non_facture'
        },
        numero_facture: String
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

// Index pour optimiser les performances
CreneauDisponibiliteSchema.index({ pharmacie_id: 1, professionnel_id: 1 });
CreneauDisponibiliteSchema.index({ jour_semaine: 1, actif: 1 });

RendezVousSchema.index({ client_id: 1, date_rendez_vous: -1 });
RendezVousSchema.index({ pharmacie_id: 1, date_rendez_vous: 1 });
RendezVousSchema.index({ professionnel_id: 1, date_rendez_vous: 1 });
RendezVousSchema.index({ statut: 1, date_rendez_vous: 1 });
RendezVousSchema.index({ date_rendez_vous: 1, heure_debut: 1 });

// Méthodes pour les créneaux de disponibilité
CreneauDisponibiliteSchema.methods.genererCreneauxLibres = function(dateDebut, dateFin) {
    const creneauxLibres = [];
    const date = new Date(dateDebut);
    
    while (date <= dateFin) {
        const jourSemaine = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][date.getDay()];
        
        if (jourSemaine === this.jour_semaine && this.actif) {
            // Vérifier s'il n'y a pas d'exception pour cette date
            const exception = this.exceptions.find(exc => 
                exc.date.toDateString() === date.toDateString()
            );
            
            if (!exception) {
                // Générer les créneaux pour cette journée
                const heureDebut = parseInt(this.heure_debut.replace(':', ''));
                const heureFin = parseInt(this.heure_fin.replace(':', ''));
                
                for (let heure = heureDebut; heure < heureFin; heure += this.duree_rendez_vous) {
                    const heureStr = Math.floor(heure / 100).toString().padStart(2, '0') + ':' + 
                                   (heure % 100).toString().padStart(2, '0');
                    
                    creneauxLibres.push({
                        date: new Date(date),
                        heure: heureStr,
                        disponible: true
                    });
                }
            }
        }
        
        date.setDate(date.getDate() + 1);
    }
    
    return creneauxLibres;
};

// Méthodes pour les rendez-vous
RendezVousSchema.methods.confirmer = function(userId) {
    this.statut = 'confirme';
    this.historique_modifications.push({
        action: 'confirmation',
        ancien_statut: 'programme',
        nouveau_statut: 'confirme',
        modifie_par: userId,
        commentaire: 'Rendez-vous confirmé'
    });
    this.updated_date = new Date();
    return this.save();
};

RendezVousSchema.methods.annuler = function(userId, raison, annulePar = 'client') {
    const nouveauStatut = annulePar === 'client' ? 'annule_client' : 'annule_pharmacie';
    this.statut = nouveauStatut;
    
    this.historique_modifications.push({
        action: 'annulation',
        ancien_statut: this.statut,
        nouveau_statut: nouveauStatut,
        modifie_par: userId,
        commentaire: raison
    });
    
    this.updated_date = new Date();
    return this.save();
};

RendezVousSchema.methods.reporter = function(nouvelleDateHeure, userId, raison) {
    const ancienneDate = this.date_rendez_vous;
    const ancienneHeure = this.heure_debut;
    
    this.date_rendez_vous = nouvelleDateHeure.date;
    this.heure_debut = nouvelleDateHeure.heure_debut;
    this.heure_fin = nouvelleDateHeure.heure_fin;
    this.statut = 'reporte';
    
    this.historique_modifications.push({
        action: 'report',
        ancien_statut: this.statut,
        nouveau_statut: 'reporte',
        modifie_par: userId,
        commentaire: `Reporté du ${ancienneDate.toLocaleDateString()} ${ancienneHeure} au ${nouvelleDateHeure.date.toLocaleDateString()} ${nouvelleDateHeure.heure_debut}. Raison: ${raison}`
    });
    
    this.updated_date = new Date();
    return this.save();
};

RendezVousSchema.methods.marquerTermine = function(userId, notesConsultation) {
    this.statut = 'termine';
    this.consultation.heure_fin_effective = new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
    });
    
    if (notesConsultation) {
        this.consultation.notes_consultation = notesConsultation;
    }
    
    // Calculer la durée effective
    if (this.consultation.heure_debut_effective) {
        const debut = new Date('1970-01-01T' + this.consultation.heure_debut_effective + ':00Z');
        const fin = new Date('1970-01-01T' + this.consultation.heure_fin_effective + ':00Z');
        this.consultation.duree_effective = (fin - debut) / (1000 * 60); // en minutes
    }
    
    this.historique_modifications.push({
        action: 'completion',
        ancien_statut: 'en_cours',
        nouveau_statut: 'termine',
        modifie_par: userId,
        commentaire: 'Consultation terminée'
    });
    
    this.updated_date = new Date();
    return this.save();
};

// Middleware pour mise à jour automatique
RendezVousSchema.pre('save', function(next) {
    this.updated_date = new Date();
    next();
});

// Méthode statique pour trouver les créneaux disponibles
RendezVousSchema.statics.trouverCreneauxDisponibles = async function(pharmacieId, professionnelId, dateDebut, dateFin) {
    const CreneauDisponibilite = mongoose.model('CreneauDisponibilite');
    
    // Récupérer les créneaux de disponibilité
    const creneaux = await CreneauDisponibilite.find({
        pharmacie_id: pharmacieId,
        professionnel_id: professionnelId,
        actif: true
    });
    
    // Récupérer les rendez-vous déjà pris
    const rdvExistants = await this.find({
        pharmacie_id: pharmacieId,
        professionnel_id: professionnelId,
        date_rendez_vous: {
            $gte: dateDebut,
            $lte: dateFin
        },
        statut: { $in: ['programme', 'confirme', 'en_cours'] }
    });
    
    // Générer tous les créneaux possibles
    let creneauxLibres = [];
    creneaux.forEach(creneau => {
        const creneauxJour = creneau.genererCreneauxLibres(dateDebut, dateFin);
        creneauxLibres = creneauxLibres.concat(creneauxJour);
    });
    
    // Exclure les créneaux déjà pris
    rdvExistants.forEach(rdv => {
        creneauxLibres = creneauxLibres.filter(creneau => {
            return !(creneau.date.toDateString() === rdv.date_rendez_vous.toDateString() &&
                    creneau.heure === rdv.heure_debut);
        });
    });
    
    return creneauxLibres.sort((a, b) => new Date(a.date + ' ' + a.heure) - new Date(b.date + ' ' + b.heure));
};

export const CreneauDisponibilite = mongoose.model('CreneauDisponibilite', CreneauDisponibiliteSchema);
export const RendezVous = mongoose.model('RendezVous', RendezVousSchema);

export { CreneauDisponibiliteSchema, RendezVousSchema };