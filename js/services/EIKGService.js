/**
 * @file EIKGService.js
 * @description Provides Eikgservice behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module EIKGService
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Eikgservice responsibility owned by this module.
 *
 * @exports
 * EIKGService
 *
 * @dependencies
 * - ../core/Telemetry.js
 * - ../core/FSQConfig.js
 * - ../core/FSQEventBus.js
 * - ../core/Utils.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { Telemetry } from '../core/Telemetry.js';
import { config } from '../core/FSQConfig.js';
import { FSQEventBus } from '../core/FSQEventBus.js';
import { LOG, Toast, generateId, formatISO } from '../core/Utils.js';

/**
 * @description Coordinates the EIKGService browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class EIKGService {
    /**
     * Initialize the EIKG Service
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();

        // State
        this.state = {
            isReady: false,
            schema: null,
            entities: new Map(),
            relationships: new Map(),
            evidence: new Map(),
            queries: [],
            cache: new Map(),
            statistics: {
                totalEntities: 0,
                totalRelationships: 0,
                totalEvidence: 0,
                totalQueries: 0,
            },
        };

        // Entity types
        this.ENTITY_TYPES = {
            MISSION: 'mission',
            ANALYSIS: 'analysis',
            DATASET: 'dataset',
            SCENE: 'scene',
            FEATURE: 'feature',
            MINERAL: 'mineral',
            ALTERATION_ZONE: 'alteration_zone',
            EVIDENCE: 'evidence',
            DECISION: 'decision',
            REPORT: 'report',
            OBSERVATION: 'observation',
            ASSAY: 'assay',
            TARGET: 'target',
            PERSONA: 'persona',
            USER: 'user',
            LOCATION: 'location',
        };

        // Relationship types
        this.RELATIONSHIP_TYPES = {
            DERIVED_FROM: 'derived_from',
            SUPPORTS: 'supports',
            CONTRADICTS: 'contradicts',
            CONTAINS: 'contains',
            PART_OF: 'part_of',
            LOCATED_AT: 'located_at',
            CREATED_BY: 'created_by',
            USES: 'uses',
            PRODUCES: 'produces',
            VALIDATES: 'validates',
            REFERENCES: 'references',
            HAS_EVIDENCE: 'has_evidence',
            INFORMS: 'informs',
            PRECEDES: 'precedes',
            FOLLOWS: 'follows',
            EQUIVALENT_TO: 'equivalent_to',
            RELATED_TO: 'related_to',
        };

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.eikg('Initializing EIKGService...');
        this._setupEventListeners();
        this._loadSchema();

        LOG.eikg('EIKGService initialized', {
            entities: this.state.entities.size,
            relationships: this.state.relationships.size,
        });
    }

    _setupEventListeners() {
        // Listen for mission events
        this.events.on('mission:created', (data) => {
            this.createEntity(this.ENTITY_TYPES.MISSION, {
                id: data.missionId,
                name: `Mission ${data.missionId}`,
                properties: data.params || {},
                timestamp: new Date().toISOString(),
            });
        });

        this.events.on('mission:completed', (data) => {
            this.updateEntity(data.missionId, {
                status: 'completed',
                completedAt: new Date().toISOString(),
            });
        });

        // Listen for analysis events
        this.events.on('analysis:result', (data) => {
            this.createEntity(this.ENTITY_TYPES.ANALYSIS, {
                id: data.id || generateId('analysis'),
                name: data.title || 'Analysis Result',
                properties: data,
                timestamp: new Date().toISOString(),
            });
        });

        // Listen for evidence events
        this.events.on('inspector:evidence:added', (data) => {
            this.addEvidence(data.evidence);
        });

        LOG.eikg('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SCHEMA
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _loadSchema() {
        try {
            if (this.api && this.api.getToken()) { // Only attempt API call if a token exists
                const schema = await this.api.get('/eikg/schema');
                this.state.schema = schema;
            } else {
                this.state.schema = this._getDefaultSchema();
            }
            this.state.isReady = true;
            LOG.eikg('Schema loaded');
        } catch (err) {
            LOG.error('EIKG', 'Failed to load schema', { error: err.message });
            this.state.schema = this._getDefaultSchema();
            this.state.isReady = true;
        }
    }

    _getDefaultSchema() {
        return {
            entityTypes: Object.values(this.ENTITY_TYPES),
            relationshipTypes: Object.values(this.RELATIONSHIP_TYPES),
            properties: {
                mission: ['id', 'name', 'status', 'createdAt', 'completedAt', 'zone', 'objective'],
                analysis: ['id', 'name', 'type', 'timestamp', 'confidence', 'results'],
                evidence: ['id', 'type', 'title', 'description', 'timestamp', 'source', 'confidence'],
                dataset: ['id', 'name', 'provider', 'resolution', 'date'],
                feature: ['id', 'name', 'type', 'geometry', 'properties'],
                mineral: ['id', 'name', 'formula', 'type', 'alteration'],
            },
            constraints: {
                mission: { required: ['id', 'name'] },
                analysis: { required: ['id', 'name', 'type'] },
                evidence: { required: ['id', 'type', 'title'] },
            },
        };
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // ENTITY MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Create a new entity
     * @param {string} type - Entity type
     * @param {Object} data - Entity data
     * @param {Object} options - Creation options
     * @returns {Promise<Object>} Created entity
     */
    async createEntity(type, data, options = {}) {
        const id = data.id || generateId(type);
        const entity = {
            id,
            type,
            name: data.name || `${type}_${id.slice(0, 6)}`,
            properties: { ...data },
            createdAt: data.timestamp || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            version: 1,
        };

        // Remove id from properties to avoid duplication
        delete entity.properties.id;
        delete entity.properties.timestamp;

        // Validate
        if (!this._validateEntity(type, entity)) {
            throw new Error(`Invalid entity data for type ${type}`);
        }

        // Store
        this.state.entities.set(id, entity);
        this.state.statistics.totalEntities++;

        // API persistence if available
        if (this.api) {
            try {
                await this.api.post('/eikg/entities', entity);
            } catch (err) {
                LOG.warn('EIKG', 'Failed to persist entity', { error: err.message });
            }
        }

        LOG.eikg('Entity created', { type, id, name: entity.name });
        this.events.emit('eikg:entity:created', { entity });
        return entity;
    }

    /**
     * Get an entity by ID
     * @param {string} id - Entity ID
     * @returns {Object|null} Entity or null
     */
    getEntity(id) {
        return this.state.entities.get(id) || null;
    }

    /**
     * Update an entity
     * @param {string} id - Entity ID
     * @param {Object} data - Updated data
     * @param {Object} options - Update options
     * @returns {Promise<Object>} Updated entity
     */
    async updateEntity(id, data, options = {}) {
        const entity = this.state.entities.get(id);
        if (!entity) {
            throw new Error(`Entity ${id} not found`);
        }

        const updated = {
            ...entity,
            properties: { ...entity.properties, ...data },
            updatedAt: new Date().toISOString(),
            version: entity.version + 1,
        };

        this.state.entities.set(id, updated);

        if (this.api) {
            try {
                await this.api.put(`/eikg/entities/${id}`, updated);
            } catch (err) {
                LOG.warn('EIKG', 'Failed to update entity', { error: err.message });
            }
        }

        LOG.eikg('Entity updated', { id, version: updated.version });
        this.events.emit('eikg:entity:updated', { entity: updated });
        return updated;
    }

    /**
     * Delete an entity
     * @param {string} id - Entity ID
     * @param {Object} options - Delete options
     * @returns {Promise<boolean>} True if deleted
     */
    async deleteEntity(id, options = {}) {
        if (!this.state.entities.has(id)) {
            return false;
        }

        // Delete related relationships
        const related = this.findRelationships({ source: id });
        related.forEach(rel => {
            this.state.relationships.delete(rel.id);
        });

        this.state.entities.delete(id);
        this.state.statistics.totalEntities--;

        if (this.api) {
            try {
                await this.api.delete(`/eikg/entities/${id}`);
            } catch (err) {
                LOG.warn('EIKG', 'Failed to delete entity', { error: err.message });
            }
        }

        LOG.eikg('Entity deleted', { id });
        this.events.emit('eikg:entity:deleted', { id });
        return true;
    }

    /**
     * Find entities by criteria
     * @param {Object} criteria - Search criteria
     * @param {string} criteria.type - Entity type
     * @param {string} criteria.name - Entity name (partial match)
     * @param {Object} criteria.properties - Property filters
     * @param {Date} criteria.createdAfter - Created after date
     * @param {Date} criteria.createdBefore - Created before date
     * @param {number} criteria.limit - Max results
     * @param {number} criteria.offset - Result offset
     * @returns {Array} Matching entities
     */
    findEntities(criteria = {}) {
        let results = Array.from(this.state.entities.values());

        // Filter by type
        if (criteria.type) {
            results = results.filter(e => e.type === criteria.type);
        }

        // Filter by name (partial match)
        if (criteria.name) {
            const name = criteria.name.toLowerCase();
            results = results.filter(e => 
                e.name.toLowerCase().includes(name) ||
                e.id.toLowerCase().includes(name)
            );
        }

        // Filter by properties
        if (criteria.properties) {
            for (const [key, value] of Object.entries(criteria.properties)) {
                results = results.filter(e => 
                    e.properties[key] !== undefined && 
                    e.properties[key] === value
                );
            }
        }

        // Filter by date
        if (criteria.createdAfter) {
            const date = new Date(criteria.createdAfter);
            results = results.filter(e => new Date(e.createdAt) >= date);
        }
        if (criteria.createdBefore) {
            const date = new Date(criteria.createdBefore);
            results = results.filter(e => new Date(e.createdAt) <= date);
        }

        // Sort by createdAt (newest first)
        results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        // Apply pagination
        if (criteria.offset !== undefined) {
            results = results.slice(criteria.offset);
        }
        if (criteria.limit !== undefined) {
            results = results.slice(0, criteria.limit);
        }

        return results;
    }

    /**
     * Get all entities of a type
     * @param {string} type - Entity type
     * @returns {Array} Entities of the type
     */
    getEntitiesByType(type) {
        return this.findEntities({ type });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // RELATIONSHIP MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Create a relationship between entities
     * @param {string} sourceId - Source entity ID
     * @param {string} targetId - Target entity ID
     * @param {string} type - Relationship type
     * @param {Object} properties - Relationship properties
     * @param {Object} options - Creation options
     * @returns {Promise<Object>} Created relationship
     */
    async createRelationship(sourceId, targetId, type, properties = {}, options = {}) {
        // Validate entities exist
        if (!this.state.entities.has(sourceId)) {
            throw new Error(`Source entity ${sourceId} not found`);
        }
        if (!this.state.entities.has(targetId)) {
            throw new Error(`Target entity ${targetId} not found`);
        }

        const id = generateId('rel');
        const relationship = {
            id,
            source: sourceId,
            target: targetId,
            type,
            properties: { ...properties },
            createdAt: new Date().toISOString(),
        };

        this.state.relationships.set(id, relationship);
        this.state.statistics.totalRelationships++;

        if (this.api) {
            try {
                await this.api.post('/eikg/relationships', relationship);
            } catch (err) {
                LOG.warn('EIKG', 'Failed to persist relationship', { error: err.message });
            }
        }

        LOG.eikg('Relationship created', { source: sourceId, target: targetId, type });
        this.events.emit('eikg:relationship:created', { relationship });
        return relationship;
    }

    /**
     * Get a relationship by ID
     * @param {string} id - Relationship ID
     * @returns {Object|null} Relationship or null
     */
    getRelationship(id) {
        return this.state.relationships.get(id) || null;
    }

    /**
     * Find relationships by criteria
     * @param {Object} criteria - Search criteria
     * @param {string} criteria.source - Source entity ID
     * @param {string} criteria.target - Target entity ID
     * @param {string} criteria.type - Relationship type
     * @param {Date} criteria.createdAfter - Created after date
     * @param {Date} criteria.createdBefore - Created before date
     * @param {number} criteria.limit - Max results
     * @returns {Array} Matching relationships
     */
    findRelationships(criteria = {}) {
        let results = Array.from(this.state.relationships.values());

        if (criteria.source) {
            results = results.filter(r => r.source === criteria.source);
        }
        if (criteria.target) {
            results = results.filter(r => r.target === criteria.target);
        }
        if (criteria.type) {
            results = results.filter(r => r.type === criteria.type);
        }
        if (criteria.createdAfter) {
            const date = new Date(criteria.createdAfter);
            results = results.filter(r => new Date(r.createdAt) >= date);
        }
        if (criteria.createdBefore) {
            const date = new Date(criteria.createdBefore);
            results = results.filter(r => new Date(r.createdAt) <= date);
        }

        results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        if (criteria.limit !== undefined) {
            results = results.slice(0, criteria.limit);
        }

        return results;
    }

    /**
     * Delete a relationship
     * @param {string} id - Relationship ID
     * @returns {Promise<boolean>} True if deleted
     */
    async deleteRelationship(id) {
        if (!this.state.relationships.has(id)) {
            return false;
        }

        this.state.relationships.delete(id);
        this.state.statistics.totalRelationships--;

        if (this.api) {
            try {
                await this.api.delete(`/eikg/relationships/${id}`);
            } catch (err) {
                LOG.warn('EIKG', 'Failed to delete relationship', { error: err.message });
            }
        }

        LOG.eikg('Relationship deleted', { id });
        this.events.emit('eikg:relationship:deleted', { id });
        return true;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVIDENCE MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Add evidence to the knowledge graph
     * @param {Object} evidence - Evidence data
     * @param {string} evidence.type - Evidence type
     * @param {string} evidence.title - Evidence title
     * @param {string} evidence.description - Evidence description
     * @param {Object} evidence.source - Evidence source
     * @param {number} evidence.confidence - Confidence score (0-1)
     * @param {Object} options - Additional options
     * @returns {Promise<Object>} Created evidence entity
     */
    async addEvidence(evidence, options = {}) {
        const id = evidence.id || generateId('evd');
        const entity = {
            id,
            type: this.ENTITY_TYPES.EVIDENCE,
            name: evidence.title || `Evidence ${id.slice(0, 6)}`,
            properties: {
                ...evidence,
                confidence: evidence.confidence ?? null,
                timestamp: evidence.timestamp || new Date().toISOString(),
            },
            createdAt: evidence.timestamp || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            version: 1,
        };

        delete entity.properties.id;
        delete entity.properties.timestamp;

        this.state.entities.set(id, entity);
        this.state.statistics.totalEntities++;
        this.state.statistics.totalEvidence++;

        // Store in evidence map for quick access
        this.state.evidence.set(id, entity);

        if (this.api) {
            try {
                await this.api.post('/eikg/evidence', entity);
            } catch (err) {
                LOG.warn('EIKG', 'Failed to persist evidence', { error: err.message });
            }
        }

        LOG.eikg('Evidence added', { id, type: evidence.type });
        this.events.emit('eikg:evidence:added', { evidence: entity });
        return entity;
    }

    /**
     * Get evidence by ID
     * @param {string} id - Evidence ID
     * @returns {Object|null} Evidence or null
     */
    getEvidence(id) {
        return this.state.evidence.get(id) || null;
    }

    /**
     * Get all evidence
     * @param {Object} filters - Filter criteria
     * @returns {Array} Evidence items
     */
    getEvidenceList(filters = {}) {
        let results = Array.from(this.state.evidence.values());

        if (filters.type) {
            results = results.filter(e => e.properties.type === filters.type);
        }
        if (filters.minConfidence !== undefined) {
            results = results.filter(e => e.properties.confidence >= filters.minConfidence);
        }
        if (filters.source) {
            results = results.filter(e => e.properties.source === filters.source);
        }

        results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        if (filters.limit !== undefined) {
            results = results.slice(0, filters.limit);
        }

        return results;
    }

    /**
     * Delete evidence
     * @param {string} id - Evidence ID
     * @returns {Promise<boolean>} True if deleted
     */
    async deleteEvidence(id) {
        if (!this.state.evidence.has(id)) {
            return false;
        }

        this.state.evidence.delete(id);
        return this.deleteEntity(id);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // QUERY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Query the knowledge graph
     * @param {string} query - Query string (SPARQL-like or natural language)
     * @param {Object} options - Query options
     * @returns {Promise<Object>} Query results
     */
    async query(query, options = {}) {
        LOG.eikg('Querying knowledge graph', { query: query.slice(0, 100) });

        try {
            if (!this.api) {
                throw new Error('EIKG queries require the authenticated Gateway API client.');
            }
            const results = await this.api.post('/eikg/query', {
                query,
                ...options,
            });

            this.state.queries.push({
                query,
                timestamp: new Date().toISOString(),
                resultCount: results.results?.length || 0,
            });
            this.state.statistics.totalQueries++;

            LOG.eikg('Query complete', { resultCount: results.results?.length || 0 });
            return results;

        } catch (err) {
            LOG.error('EIKG', 'Query failed', { error: err.message });
            throw err;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // PROVENANCE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get provenance for a specific entity
     * @param {string} entityId - Entity ID
     * @param {Object} options - Options
     * @param {number} options.depth - Depth of traversal
     * @param {Array} options.types - Relationship types to include
     * @returns {Promise<Object>} Provenance graph
     */
    async getProvenance(entityId, options = {}) {
        LOG.eikg('Getting provenance', { entityId });

        const {
            depth = 3,
            types = null,
        } = options;

        const entity = this.getEntity(entityId);
        if (!entity) {
            throw new Error(`Entity ${entityId} not found`);
        }

        const graph = {
            nodes: [entity],
            edges: [],
        };

        const visited = new Set([entityId]);
        const queue = [{ entity, currentDepth: 0 }];

        while (queue.length > 0) {
            const { entity: current, currentDepth } = queue.shift();

            if (currentDepth >= depth) continue;

            // Find relationships
            const rels = this.findRelationships({
                source: current.id,
                target: current.id,
            });

            for (const rel of rels) {
                let targetEntity = null;
                if (rel.source === current.id) {
                    targetEntity = this.getEntity(rel.target);
                } else {
                    targetEntity = this.getEntity(rel.source);
                }

                if (targetEntity && !visited.has(targetEntity.id)) {
                    // Check type filter
                    if (types && !types.includes(rel.type)) continue;

                    visited.add(targetEntity.id);
                    graph.nodes.push(targetEntity);
                    graph.edges.push({
                        source: rel.source,
                        target: rel.target,
                        type: rel.type,
                        properties: rel.properties,
                    });

                    queue.push({
                        entity: targetEntity,
                        currentDepth: currentDepth + 1,
                    });
                }
            }
        }

        graph.sourceStatus = 'local_graph';
        graph.evidenceValidationStatus = 'not_assessed';
        return graph;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // STATISTICS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get knowledge graph statistics
     * @returns {Object} Statistics
     */
    getStatistics() {
        return {
            ...this.state.statistics,
            entitiesByType: this._getEntityTypeCounts(),
            relationshipsByType: this._getRelationshipTypeCounts(),
            timestamp: new Date().toISOString(),
        };
    }

    _getEntityTypeCounts() {
        const counts = {};
        for (const entity of this.state.entities.values()) {
            counts[entity.type] = (counts[entity.type] || 0) + 1;
        }
        return counts;
    }

    _getRelationshipTypeCounts() {
        const counts = {};
        for (const rel of this.state.relationships.values()) {
            counts[rel.type] = (counts[rel.type] || 0) + 1;
        }
        return counts;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // VALIDATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _validateEntity(type, entity) {
        const schema = this.state.schema;
        if (!schema) return true;

        const constraints = schema.constraints?.[type];
        if (!constraints) return true;

        // Check required fields
        if (constraints.required) {
            for (const field of constraints.required) {
                if (field === 'id') continue;
                if (entity.properties[field] === undefined || 
                    entity.properties[field] === null) {
                    LOG.warn('EIKG', `Missing required field ${field} for ${type}`);
                    return false;
                }
            }
        }

        return true;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.state.entities.clear();
        this.state.relationships.clear();
        this.state.evidence.clear();
        this.state.cache.clear();
        this.state.queries = [];
        this.state.statistics = {
            totalEntities: 0,
            totalRelationships: 0,
            totalEvidence: 0,
            totalQueries: 0,
        };
        LOG.eikg('EIKGService destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(EIKGService);
export default EIKGService;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
