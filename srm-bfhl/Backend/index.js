const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

function validateEdge(entry) {
    if (typeof entry !== "string") return "invalid";

    const trimmed = entry.trim();
    const pattern = /^[A-Z]->[A-Z]$/;

    if (!pattern.test(trimmed)) return "invalid";

    const [parent, child] = trimmed.split("->");

    if (parent === child) return "invalid";

    return trimmed;
}

function processEdges(validEdges) {
    const childrenOf = {};
    const parentOf = {};

    for (const edge of validEdges) {
        const [parent, child] = edge.split("->");

        if (!childrenOf[parent]) childrenOf[parent] = [];
        if (!childrenOf[child]) childrenOf[child] = [];

        if (parentOf[child] !== undefined) continue;

        parentOf[child] = parent;
        childrenOf[parent].push(child);
    }

    const allNodes = new Set([
        ...Object.keys(childrenOf),
        ...Object.keys(parentOf)
    ]);

    function findConnectedGroup(startNode) {
        const group = new Set();
        const queue = [startNode];

        while (queue.length > 0) {
            const current = queue.shift();

            if (group.has(current)) continue;
            group.add(current);

            for (const child of childrenOf[current] || []) {
                if (!group.has(child)) queue.push(child);
            }

            if (parentOf[current] && !group.has(parentOf[current])) {
                queue.push(parentOf[current]);
            }
        }

        return [...group];
    }

    const visited = new Set();
    const groups = [];

    for (const node of allNodes) {
        if (!visited.has(node)) {
            const group = findConnectedGroup(node);
            group.forEach(n => visited.add(n));
            groups.push(group);
        }
    }

    return { childrenOf, parentOf, groups };
}

function checkCycle(nodes, childrenOf) {
    const color = {};
    for (const n of nodes) color[n] = 0;

    function dfs(node) {
        color[node] = 1;

        for (const child of childrenOf[node] || []) {
            if (color[child] === 1) return true;
            if (color[child] === 0 && dfs(child)) return true;
        }

        color[node] = 2;
        return false;
    }

    for (const n of nodes) {
        if (color[n] === 0 && dfs(n)) return true;
    }

    return false;
}

function buildNestedTree(node, childrenOf, seen = new Set()) {
    if (seen.has(node)) return {};
    seen.add(node);

    const result = {};
    for (const child of childrenOf[node] || []) {
        result[child] = buildNestedTree(child, childrenOf, new Set(seen));
    }

    return result;
}

function getDepth(node, childrenOf, seen = new Set()) {
    if (seen.has(node)) return 1;
    seen.add(node);

    const kids = childrenOf[node] || [];
    if (kids.length === 0) return 1;

    return 1 + Math.max(...kids.map(c => getDepth(c, childrenOf, new Set(seen))));
}

app.get("/", (req, res) => {
    res.send("API Running");
});

app.post("/bfhl", (req, res) => {
    const { data } = req.body;

    if (!Array.isArray(data)) {
        return res.status(400).json({ error: "data must be an array" });
    }

    const invalidEntries = [];
    const duplicateEdges = [];
    const seenEdges = new Set();
    const validEdges = [];

    for (const item of data) {
        const result = validateEdge(item);

        if (result === "invalid") {
            invalidEntries.push(typeof item === "string" ? item.trim() : item);
            continue;
        }

        if (seenEdges.has(result)) {
            if (!duplicateEdges.includes(result)) duplicateEdges.push(result);
            continue;
        }

        seenEdges.add(result);
        validEdges.push(result);
    }

    const { childrenOf, parentOf, groups } = processEdges(validEdges);

    const hierarchies = [];

    for (const group of groups) {
        const groupRoots = group.filter(n => parentOf[n] === undefined).sort();
        const cycleFound = checkCycle(group, childrenOf);

        if (cycleFound) {
            const cycleRoot = groupRoots.length > 0 ? groupRoots[0] : [...group].sort()[0];

            hierarchies.push({
                root: cycleRoot,
                tree: {},
                has_cycle: true
            });
        } else {
            for (const root of groupRoots) {
                const nestedTree = {};
                nestedTree[root] = buildNestedTree(root, childrenOf);

                const depth = getDepth(root, childrenOf);

                hierarchies.push({
                    root,
                    tree: nestedTree,
                    depth
                });
            }
        }
    }

    const trees = hierarchies.filter(h => !h.has_cycle);
    const cycles = hierarchies.filter(h => h.has_cycle);

    let largestRoot = "";
    let maxDepth = -1;

    for (const h of trees) {
        if (h.depth > maxDepth || (h.depth === maxDepth && h.root < largestRoot)) {
            maxDepth = h.depth;
            largestRoot = h.root;
        }
    }

    return res.json({
        user_id: "rajaman73",
        email_id: "ar0890@srmist.edu.in",
        college_roll_number: "RA2311050010011",
        hierarchies,
        invalid_entries: invalidEntries,
        duplicate_edges: duplicateEdges,
        summary: {
            total_trees: trees.length,
            total_cycles: cycles.length,
            largest_tree_root: largestRoot
        }
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`API running on http://localhost:${PORT}`);
});