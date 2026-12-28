import mongoose, { Schema, model } from 'mongoose';
import { ITeam } from './team.schema.js';

const teamSchema = new Schema<ITeam>(
    {
        name: String,
        owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
        members: [{
            user: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
            role: { type: String, enum: ['Editor', 'Viewer'], default: 'Editor' }
        }]
    },
    {
        strict: true,
        strictQuery: true,
    },
);

// Indexes supporting team membership lookups for task visibility & permissions
teamSchema.index({ owner: 1 }, { name: 'idx_team_owner' });
teamSchema.index({ 'members.user': 1 }, { name: 'idx_team_members_user' });

export const Team = model<ITeam>('Team', teamSchema);