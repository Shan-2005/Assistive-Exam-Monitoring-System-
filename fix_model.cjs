
const fs = require('fs');
const path = require('path');

const modelPath = path.join(__dirname, 'public/models/exam_model_tfjs/model.json');

try {
    const rawData = fs.readFileSync(modelPath);
    const model = JSON.parse(rawData);

    let fixedCount = 0;

    if (model.modelTopology && model.modelTopology.modelOutline && model.modelTopology.model_config && model.modelTopology.model_config.config && model.modelTopology.model_config.config.layers) {
        // Fallback if needed, but usually just model_config
    }

    // Direct path to layers
    const layers = model.modelTopology?.model_config?.config?.layers;

    if (layers) {
        layers.forEach(layer => {
            if (layer.inbound_nodes && layer.inbound_nodes.length > 0) {
                // Check if it's the object format (Keras v3)
                if (typeof layer.inbound_nodes[0] === 'object' && !Array.isArray(layer.inbound_nodes[0]) && layer.inbound_nodes[0].args) {

                    const newInboundNodes = layer.inbound_nodes.map(nodeCall => {
                        const connections = [];

                        // Recursive function to find keras_history
                        function findKerasHistory(obj) {
                            if (!obj) return;

                            if (Array.isArray(obj)) {
                                obj.forEach(item => findKerasHistory(item));
                                return;
                            }

                            if (typeof obj === 'object') {
                                if (obj.config && obj.config.keras_history) {
                                    connections.push(obj.config.keras_history);
                                } else {
                                    // Deep search objects (like args wrapping)
                                    Object.values(obj).forEach(val => findKerasHistory(val));
                                }
                            }
                        }

                        if (nodeCall.args) {
                            findKerasHistory(nodeCall.args);
                        }

                        return connections;
                    });

                    layer.inbound_nodes = newInboundNodes;
                    fixedCount++;
                }
            }
        });
    }

    if (fixedCount > 0) {
        // Backup original
        fs.copyFileSync(modelPath, modelPath + '.bak');

        fs.writeFileSync(modelPath, JSON.stringify(model, null, 4)); // Pretty print for valid JSON
        console.log(`Successfully fixed ${fixedCount} layers in model.json`);
    } else {
        console.log("No layers required fixing or structure mismatch.");
    }

} catch (err) {
    console.error("Error fixing model:", err);
}
